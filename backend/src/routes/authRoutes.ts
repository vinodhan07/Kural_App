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
  } catch {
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
      },
    });
  } catch (error) {
    const isCooldown = error instanceof Error && error.message.includes("wait");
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
  } catch {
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
authRouter.get("/me", requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  res.json({
    success: true,
    data: req.user,
  });
});
