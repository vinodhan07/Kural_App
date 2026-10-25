import { Router, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import {
  verifyGoogleToken,
  generateEmailOtp,
  verifyEmailOtp,
  signUserToken,
} from "../services/authService.js";
import { sendOtpEmail } from "../services/emailService.js";

export const authRouter = Router();

/**
 * POST /api/v1/auth/google
 * Validates Google ID token and returns session JWT + user profile
 */
authRouter.post("/google", async (req: Request, res: Response): Promise<void> => {
  try {
    const { idToken, userProfile } = req.body;
    let user;

    if (idToken && typeof idToken === "string") {
      user = await verifyGoogleToken(idToken);
    } else if (userProfile && typeof userProfile.email === "string" && userProfile.email.includes("@")) {
      user = {
        id: userProfile.id || `usr_google_${Date.now()}`,
        email: userProfile.email,
        displayName: userProfile.displayName || userProfile.email.split("@")[0] || "Google Member",
        avatarUrl: userProfile.avatarUrl || null,
        provider: "google" as const,
        createdAt: Date.now(),
      };
    } else {
      res.status(400).json({ error: { message: "Valid Google ID token or user profile is required" } });
      return;
    }

    const token = signUserToken(user);

    res.json({
      success: true,
      data: {
        token,
        user,
      },
    });
  } catch (error) {
    console.error("Google auth failed:", error);
    res.status(401).json({
      error: { message: error instanceof Error ? error.message : "Authentication failed" },
    });
  }
});

/**
 * POST /api/v1/auth/otp/send
 * Sends 6-digit verification code to email
 */
authRouter.post("/otp/send", async (req: Request, res: Response): Promise<void> => {
  try {
    const { email } = req.body;
    if (!email || typeof email !== "string" || !email.includes("@")) {
      res.status(400).json({ error: { message: "Valid email address is required" } });
      return;
    }

    const code = generateEmailOtp(email);
    await sendOtpEmail({ to: email, code });

    res.json({
      success: true,
      data: {
        message: "Verification code sent to your email",
      },
    });
  } catch (error) {
    const isCooldown = error instanceof Error && error.message.includes("wait");
    res.status(isCooldown ? 429 : 500).json({
      error: { message: error instanceof Error ? error.message : "Failed to generate code" },
    });
  }
});

/**
 * POST /api/v1/auth/otp/verify
 * Verifies OTP code and returns session JWT + user profile
 */
authRouter.post("/otp/verify", async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, code } = req.body;
    if (!email || !code) {
      res.status(400).json({ error: { message: "Both email and code are required" } });
      return;
    }

    const user = verifyEmailOtp(email, code);
    const token = signUserToken(user);

    res.json({
      success: true,
      data: {
        token,
        user,
      },
    });
  } catch (error) {
    res.status(400).json({
      error: { message: error instanceof Error ? error.message : "Invalid verification code" },
    });
  }
});

/**
 * GET /api/v1/auth/me
 * Retrieves current user profile from Bearer JWT
 */
authRouter.get("/me", async (req: Request, res: Response): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({ error: { message: "Missing or invalid authorization header" } });
      return;
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, env.JWT_SECRET) as jwt.JwtPayload;

    res.json({
      success: true,
      data: {
        id: decoded.sub,
        email: decoded.email,
        displayName: decoded.name || "Voice User",
        provider: decoded.provider || "google",
      },
    });
  } catch (error) {
    res.status(401).json({
      error: { message: "Session expired or invalid" },
    });
  }
});
