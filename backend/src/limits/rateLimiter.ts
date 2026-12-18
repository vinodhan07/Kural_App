import { Request, Response, NextFunction } from "express";
import { getDb } from "../db/client.js";
import { runMigrations } from "../db/migrate.js";
import { getSupabaseClient, shouldUseSupabaseCore } from "../db/supabase.js";
import { env } from "../config/env.js";
import { AuthenticatedRequest } from "../auth/middleware.js";

export function rateLimitByIp(prefix: string, maxRequests: number, windowSeconds: number) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await runMigrations();
      const db = getDb();
      const ip = req.ip || req.socket.remoteAddress || "unknown";
      const bucketKey = `${prefix}:ip:${ip}`;
      const now = Date.now();
      const windowMs = windowSeconds * 1000;

      const existing = await db.execute({
        sql: `SELECT count, window_start FROM rate_limits WHERE bucket_key = ?`,
        args: [bucketKey],
      });

      let count = 1;
      let windowStart = now;

      if (existing.rows.length > 0) {
        const prevStart = Number(existing.rows[0].window_start);
        const prevCount = Number(existing.rows[0].count);
        if (now - prevStart < windowMs) {
          windowStart = prevStart;
          count = prevCount + 1;
        }
      }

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

      await db.execute({
        sql: `INSERT INTO rate_limits (bucket_key, count, window_start)
              VALUES (?, ?, ?)
              ON CONFLICT(bucket_key) DO UPDATE SET
                count = excluded.count,
                window_start = excluded.window_start`,
        args: [bucketKey, count, windowStart],
      });

      next();
    } catch {
      // Fail open on limiter DB hiccup to avoid false outages
      next();
    }
  };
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

export async function quotaGuardMiddleware(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const userId = req.user?.id || `anon:${req.ip || "local"}`;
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
}

export async function getUserUsageSummary(userId: string, plan: "free" | "pro") {
  await runMigrations();
  const db = getDb();
  const now = new Date();
  const utcMidnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());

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
