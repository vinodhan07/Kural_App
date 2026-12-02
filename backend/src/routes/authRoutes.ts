import { Router, Request, Response } from "express";
import { env } from "../config/env.js";
import {
  verifyGoogleToken,
  upsertUser,
  generateEmailOtp,
  verifyEmailOtp,
  signUserToken,
  issueRefreshToken,
  rotateRefreshToken,
  revokeRefreshToken,
} from "../services/authService.js";
import { sendOtpEmail } from "../services/emailService.js";
import { requireAuth, AuthenticatedRequest } from "../auth/middleware.js";
import { rateLimitByIp } from "../limits/rateLimiter.js";
import { logJson } from "../observability/logger.js";
import { RequestWithId } from "../observability/requestId.js";
import { getDb } from "../db/client.js";
import { runMigrations } from "../db/migrate.js";

export const authRouter = Router();

// Strict IP rate limit on auth endpoints (L04 / L09)
const authLimiter = rateLimitByIp("auth", env.AUTH_RATE_LIMIT_PER_MIN, 60);

/**
 * POST /api/v1/auth/google
 * Validates Google ID token and returns session JWT + rotating refresh token
 */
authRouter.post("/google", authLimiter, async (req: Request, res: Response): Promise<void> => {
  try {
    const { idToken, userProfile } = req.body;
    let user;

    if (idToken && typeof idToken === "string") {
      user = await verifyGoogleToken(idToken);
    } else if (
      env.NODE_ENV !== "production" &&
      userProfile &&
      typeof userProfile.email === "string" &&
      userProfile.email.includes("@")
    ) {
      user = await upsertUser({
        id: `usr_google_${Date.now()}`,
        email: userProfile.email,
        displayName: userProfile.displayName || userProfile.email.split("@")[0] || "Google Member",
        avatarUrl: userProfile.avatarUrl || null,
        provider: "google",
      });
    } else {
      res.status(400).json({
        success: false,
        error: { code: "INVALID_CREDENTIALS", message: "Valid Google ID token is required" },
      });
      return;
    }

    const token = signUserToken(user);
    const refreshToken = await issueRefreshToken(user.id);

    res.setHeader("Cache-Control", "private, no-store");
    res.json({
      success: true,
      data: {
        token,
        refreshToken,
        user,
      },
    });
  } catch (error) {
    logJson("error", "auth_google_failed", {
      requestId: (req as RequestWithId).requestId,
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    res.status(401).json({
      success: false,
      error: { code: "AUTH_FAILED", message: "Authentication failed" },
    });
  }
});

/**
 * POST /api/v1/auth/otp/send
 * Sends 6-digit verification code to email
 */
authRouter.post("/otp/send", authLimiter, async (req: Request, res: Response): Promise<void> => {
  try {
    const { email } = req.body;
    if (!email || typeof email !== "string" || !email.includes("@") || email.length > 254) {
      res.status(400).json({
        success: false,
        error: { code: "INVALID_EMAIL", message: "Valid email address is required" },
      });
      return;
    }

    const code = await generateEmailOtp(email);
    await sendOtpEmail({ to: email, code });

    res.json({
      success: true,
      data: {
        message: "Verification code sent to your email",
        ...(env.NODE_ENV !== "production" ? { devCode: code } : {}),
      },
    });
  } catch (error) {
    const isCooldown = error instanceof Error && error.message.includes("wait");
    logJson(isCooldown ? "warn" : "error", "auth_otp_send_failed", {
      requestId: (req as RequestWithId).requestId,
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    if (isCooldown) {
      res.setHeader("Retry-After", "30");
    }
    res.status(isCooldown ? 429 : 500).json({
      success: false,
      error: {
        code: isCooldown ? "RATE_LIMITED" : "OTP_SEND_FAILED",
        message: isCooldown && error instanceof Error ? error.message : "Failed to generate verification code",
      },
    });
  }
});

/**
 * POST /api/v1/auth/otp/verify
 * Verifies OTP code and returns session JWT + rotating refresh token
 */
authRouter.post("/otp/verify", authLimiter, async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, code } = req.body;
    if (!email || !code || typeof email !== "string" || typeof code !== "string") {
      res.status(400).json({
        success: false,
        error: { code: "MISSING_FIELDS", message: "Both email and code are required" },
      });
      return;
    }

    const user = await verifyEmailOtp(email, code);
    const token = signUserToken(user);
    const refreshToken = await issueRefreshToken(user.id);

    res.setHeader("Cache-Control", "private, no-store");
    res.json({
      success: true,
      data: {
        token,
        refreshToken,
        user,
      },
    });
  } catch (error) {
    logJson("warn", "auth_otp_verify_failed", {
      requestId: (req as RequestWithId).requestId,
      message: error instanceof Error ? error.message : String(error),
    });
    res.status(401).json({
      success: false,
      error: {
        code: "INVALID_OTP",
        message: error instanceof Error ? error.message : "Invalid verification code",
      },
    });
  }
});

/**
 * POST /api/v1/auth/refresh
 * Rotates a valid refresh token for a new access + refresh token pair
 */
authRouter.post("/refresh", authLimiter, async (req: Request, res: Response): Promise<void> => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken || typeof refreshToken !== "string") {
      res.status(400).json({
        success: false,
        error: { code: "MISSING_REFRESH_TOKEN", message: "Refresh token is required" },
      });
      return;
    }

    const rotated = await rotateRefreshToken(refreshToken);
    res.setHeader("Cache-Control", "private, no-store");
    res.json({
      success: true,
      data: rotated,
    });
  } catch (error) {
    logJson("warn", "auth_refresh_failed", {
      requestId: (req as RequestWithId).requestId,
      message: error instanceof Error ? error.message : String(error),
    });
    res.status(401).json({
      success: false,
      error: { code: "REFRESH_FAILED", message: "Session expired or invalid" },
    });
  }
});

/**
 * POST /api/v1/auth/logout
 * Revokes the provided refresh token
 */
authRouter.post("/logout", async (req: Request, res: Response): Promise<void> => {
  const { refreshToken } = req.body ?? {};
  if (typeof refreshToken === "string" && refreshToken.length > 0) {
    await revokeRefreshToken(refreshToken);
  }
  res.json({ success: true, data: { loggedOut: true } });
});

/**
 * GET /api/v1/auth/me
 * Retrieves current user profile from Bearer JWT
 */
authRouter.get("/me", requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  await runMigrations();
  const db = getDb();
  const rowRes = await db.execute({
    sql: `SELECT id, email, display_name, avatar_url, provider, role, plan, created_at FROM users WHERE id = ?`,
    args: [req.user!.id],
  });
  if (rowRes.rows.length > 0) {
    const row = rowRes.rows[0];
    res.json({
      success: true,
      data: {
        id: String(row.id),
        email: String(row.email),
        displayName: String(row.display_name),
        avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
        provider: String(row.provider),
        role: row.role === "admin" ? "admin" : "user",
        plan: row.plan === "pro" ? "pro" : "free",
        createdAt: Number(row.created_at),
      },
    });
    return;
  }
  res.json({
    success: true,
    data: req.user,
  });
});

/**
 * PATCH /api/v1/auth/profile
 * Updates the authenticated user's first and last name in the database
 */
authRouter.patch("/profile", requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const firstName = typeof req.body?.firstName === "string" ? req.body.firstName.trim() : "";
  const lastName = typeof req.body?.lastName === "string" ? req.body.lastName.trim() : "";

  if (!firstName || firstName.length > 50 || lastName.length > 50) {
    res.status(400).json({
      success: false,
      error: {
        code: "INVALID_NAME",
        message: "First name is required (max 50 characters)",
      },
    });
    return;
  }

  const displayName = lastName ? `${firstName} ${lastName}` : firstName;
  await runMigrations();
  const db = getDb();

  await db.execute({
    sql: `UPDATE users SET display_name = ? WHERE id = ?`,
    args: [displayName, req.user!.id],
  });

  const userRes = await db.execute({
    sql: `SELECT id, email, display_name, avatar_url, provider, role, plan, created_at FROM users WHERE id = ?`,
    args: [req.user!.id],
  });

  const row = userRes.rows[0];
  const updatedUser = row
    ? {
        id: String(row.id),
        email: String(row.email),
        displayName: String(row.display_name),
        avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
        provider: String(row.provider) as "google" | "otp" | "guest",
        role: (row.role === "admin" ? "admin" : "user") as "user" | "admin",
        plan: (row.plan === "pro" ? "pro" : "free") as "free" | "pro",
        createdAt: Number(row.created_at),
      }
    : {
        id: req.user!.id,
        email: req.user!.email,
        displayName,
        avatarUrl: null,
        provider: (req.user!.provider === "google" ? "google" : "otp") as "google" | "otp",
        role: req.user!.role,
        plan: req.user!.plan,
        createdAt: Date.now(),
      };

  const token = signUserToken(updatedUser);
  res.json({
    success: true,
    data: {
      token,
      user: updatedUser,
    },
  });
});

/**
 * GET /api/v1/auth/stats
 * Returns account age in days (based on email account creation) and backend usage metrics
 */
authRouter.get("/stats", requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  await runMigrations();
  const db = getDb();
  const userRes = await db.execute({
    sql: `SELECT created_at FROM users WHERE id = ?`,
    args: [req.user!.id],
  });
  const createdAt = userRes.rows.length > 0 ? Number(userRes.rows[0].created_at) : Date.now();
  const daysUsed = Math.max(1, Math.ceil((Date.now() - createdAt) / (24 * 60 * 60 * 1000)));

  const usageRes = await db.execute({
    sql: `SELECT COUNT(*) AS calls, COALESCE(SUM(output_tokens), 0) AS outputTokens FROM usage_events WHERE user_id = ?`,
    args: [req.user!.id],
  });

  res.json({
    success: true,
    data: {
      daysUsed,
      createdAt,
      totalApiCalls: Number(usageRes.rows[0]?.calls ?? 0),
    },
  });
});
