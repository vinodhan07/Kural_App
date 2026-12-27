import { Request, Response, NextFunction } from "express";
import { getDb } from "../db/client.js";
import { runMigrations } from "../db/migrate.js";
import { getSupabaseClient, shouldUseSupabaseCore } from "../db/supabase.js";
import { env } from "../config/env.js";
import { AuthenticatedRequest } from "../auth/middleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const GUEST_ID_PATTERN = /^[A-Za-z0-9-]{16,64}$/;

/** Identity used for guest limits: the app's install ID when sent, otherwise the IP. */
export function guestKey(req: Request): string {
  const id = req.headers["x-guest-id"];
  return typeof id === "string" && GUEST_ID_PATTERN.test(id)
    ? `guest:${id}`
    : `anon:${req.ip || "local"}`;
}

/** Quota and usage identity for a signed-in user or a guest. */
export function callerKey(req: AuthenticatedRequest): string {
  return req.user?.id || guestKey(req);
}

export function rateLimit(
  prefix: string,
  maxRequests: number,
  windowSeconds: number,
  keyFor: (req: AuthenticatedRequest) => string
) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await runMigrations();
      const now = Date.now();
      const windowMs = windowSeconds * 1000;

      // One statement, so parallel requests cannot read the same count
      const result = await getDb().execute({
        sql: `INSERT INTO rate_limits (bucket_key, count, window_start)
              VALUES (?, 1, ?)
              ON CONFLICT(bucket_key) DO UPDATE SET
                count = CASE WHEN excluded.window_start - window_start < ? THEN count + 1 ELSE 1 END,
                window_start = CASE WHEN excluded.window_start - window_start < ? THEN window_start ELSE excluded.window_start END
              RETURNING count, window_start`,
        args: [`${prefix}:${keyFor(req as AuthenticatedRequest)}`, now, windowMs, windowMs],
      });
      const count = Number(result.rows[0].count);
      const windowStart = Number(result.rows[0].window_start);

      if (count > maxRequests) {
        const retryAfter = Math.max(1, Math.ceil((windowStart + windowMs - now) / 1000));
        res.setHeader("Retry-After", String(retryAfter));
        res.status(429).json({
          success: false,
          error: {
            code: "RATE_LIMIT_EXCEEDED",
            message: `Too many requests. Please try again in ${retryAfter} seconds.`,
          },
        });
        return;
      }
    } catch {
      // Fail open on limiter DB hiccup to avoid false outages
    }
    next();
  };
}

export function rateLimitByIp(prefix: string, maxRequests: number, windowSeconds: number) {
  return rateLimit(
    prefix,
    maxRequests,
    windowSeconds,
    (req) => `ip:${req.ip || req.socket.remoteAddress || "unknown"}`
  );
}

export function getDailyQuotaForPlan(plan: "free" | "pro"): number {
  return plan === "pro" ? env.DAILY_PRO_QUOTA : env.DAILY_FREE_QUOTA;
}

export async function checkDailyQuota(
  userId: string,
  plan: "free" | "pro"
): Promise<{ allowed: boolean; used: number; limit: number; retryAfterSeconds: number }> {
  const now = new Date();
  const utcMidnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const nextMidnight = utcMidnight + 24 * 60 * 60 * 1000;
  const limit = getDailyQuotaForPlan(plan);

  let used = 0;
  if (shouldUseSupabaseCore()) {
    const { count, error } = await getSupabaseClient()
      .from("usage_events")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("created_at", utcMidnight)
      .eq("cached", 0);
    if (!error && typeof count === "number") {
      used = count;
    }
  } else {
    await runMigrations();
    const db = getDb();
    const res = await db.execute({
      sql: `SELECT COUNT(*) AS cnt FROM usage_events
            WHERE user_id = ? AND created_at >= ? AND cached = 0`,
      args: [userId, utcMidnight],
    });
    used = Number(res.rows[0]?.cnt ?? 0);
  }

  return {
    allowed: used < limit,
    used,
    limit,
    retryAfterSeconds: Math.max(60, Math.ceil((nextMidnight - Date.now()) / 1000)),
  };
}

export const quotaGuardMiddleware = asyncHandler(async function quotaGuard(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const userId = callerKey(req);
  const plan = req.user?.plan || "free";

  const quota = await checkDailyQuota(userId, plan);
  if (!quota.allowed) {
    res.setHeader("Retry-After", String(quota.retryAfterSeconds));
    res.status(429).json({
      success: false,
      error: {
        code: "DAILY_QUOTA_EXCEEDED",
        message: `Daily AI quota (${quota.limit} requests) reached for your ${plan} plan.`,
      },
    });
    return;
  }
  next();
});

export async function getUserUsageSummary(userId: string, plan: "free" | "pro") {
  const now = new Date();
  const utcMidnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());

  if (shouldUseSupabaseCore()) {
    const { data, error } = await getSupabaseClient()
      .from("usage_events")
      .select("cached, input_tokens, output_tokens, cost_usd")
      .eq("user_id", userId)
      .gte("created_at", utcMidnight);
    if (error) throw new Error(`Supabase usage lookup failed: ${error.message}`);
    const rows = data ?? [];
    const sum = (key: "input_tokens" | "output_tokens" | "cost_usd") =>
      rows.reduce((total, row) => total + Number(row[key] ?? 0), 0);
    const billable = rows.filter((row) => Number(row.cached) === 0).length;
    const limit = getDailyQuotaForPlan(plan);
    return {
      plan,
      dailyLimit: limit,
      billableCallsToday: billable,
      remainingCallsToday: Math.max(0, limit - billable),
      totalCallsToday: rows.length,
      inputTokensToday: sum("input_tokens"),
      outputTokensToday: sum("output_tokens"),
      estimatedCostUsdToday: Number(sum("cost_usd").toFixed(6)),
    };
  }

  await runMigrations();
  const db = getDb();
  const res = await db.execute({
    sql: `SELECT
            COUNT(*) AS totalCalls,
            SUM(CASE WHEN cached = 0 THEN 1 ELSE 0 END) AS billableCalls,
            COALESCE(SUM(input_tokens), 0) AS inputTokens,
            COALESCE(SUM(output_tokens), 0) AS outputTokens,
            COALESCE(SUM(cost_usd), 0) AS costUsd
          FROM usage_events
          WHERE user_id = ? AND created_at >= ?`,
    args: [userId, utcMidnight],
  });

  const row = res.rows[0];
  const dailyLimit = getDailyQuotaForPlan(plan);
  const billableCalls = Number(row?.billableCalls ?? 0);

  return {
    plan,
    dailyLimit,
    billableCallsToday: billableCalls,
    remainingCallsToday: Math.max(0, dailyLimit - billableCalls),
    totalCallsToday: Number(row?.totalCalls ?? 0),
    inputTokensToday: Number(row?.inputTokens ?? 0),
    outputTokensToday: Number(row?.outputTokens ?? 0),
    estimatedCostUsdToday: Number(Number(row?.costUsd ?? 0).toFixed(6)),
  };
}
