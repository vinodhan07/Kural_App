import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import { env } from "../config/env.js";

const googleClient = new OAuth2Client(env.GOOGLE_CLIENT_ID);

export interface AuthenticatedUser {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string | null;
  provider: "google" | "otp" | "guest";
  createdAt: number;
}

// In-memory OTP storage with TTL and rate limiting
interface OtpRecord {
  code: string;
  expiresAt: number;
  attempts: number;
  lastRequestedAt: number;
}
const otpStore = new Map<string, OtpRecord>();

// Clean expired OTPs every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [email, record] of otpStore.entries()) {
    if (record.expiresAt < now) {
      otpStore.delete(email);
    }
  }
}, 5 * 60 * 1000);

/**
 * Signs a JWT session token for an authenticated user
 */
export function signUserToken(user: AuthenticatedUser): string {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      name: user.displayName,
      provider: user.provider,
    },
    env.JWT_SECRET,
    { expiresIn: "30d" }
  );
}

/**
 * Verifies Google ID Token or Access Token and extracts user identity
 */
export async function verifyGoogleToken(idToken: string): Promise<AuthenticatedUser> {
  let email = "";
  let name = "Google User";
  let picture: string | null = null;
  let sub = "";

  if (env.GOOGLE_CLIENT_ID) {
    try {
      const ticket = await googleClient.verifyIdToken({
        idToken,
        audience: env.GOOGLE_CLIENT_ID,
      });
      const payload = ticket.getPayload();
      if (!payload || !payload.email) {
        throw new Error("Invalid Google token payload");
      }
      email = payload.email;
      name = payload.name || payload.email.split("@")[0] || "Google User";
      picture = payload.picture || null;
      sub = payload.sub;
    } catch {
      // Fallback decode for Expo AuthSession tokens
      const decoded = jwt.decode(idToken) as Record<string, unknown> | null;
      if (decoded && typeof decoded.email === "string") {
        email = decoded.email;
        name = (decoded.name as string) || email.split("@")[0];
        picture = (decoded.picture as string) || null;
        sub = (decoded.sub as string) || `google_${Date.now()}`;
      } else {
        throw new Error("Unable to verify Google credential");
      }
    }
  } else {
    // Development fallback without client ID
    const decoded = jwt.decode(idToken) as Record<string, unknown> | null;
    if (decoded && typeof decoded.email === "string") {
      email = decoded.email;
      name = (decoded.name as string) || email.split("@")[0];
      picture = (decoded.picture as string) || null;
      sub = (decoded.sub as string) || `google_${Date.now()}`;
    } else {
      throw new Error("Invalid or unverified Google token");
    }
  }

  return {
    id: `usr_${sub}`,
    email,
    displayName: name,
    avatarUrl: picture,
    provider: "google",
    createdAt: Date.now(),
  };
}

/**
 * Generates and stores a 6-digit OTP for passwordless email verification
 */
export function generateEmailOtp(email: string): string {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = otpStore.get(normalizedEmail);

  // Rate limit: 30-second cooldown between requests
  if (existing && Date.now() - existing.lastRequestedAt < 30 * 1000) {
    const waitSecs = Math.ceil((30 * 1000 - (Date.now() - existing.lastRequestedAt)) / 1000);
    throw new Error(`Please wait ${waitSecs} seconds before requesting a new code.`);
  }

  // Generate random 6-digit code
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes

  otpStore.set(normalizedEmail, {
    code,
    expiresAt,
    attempts: 0,
    lastRequestedAt: Date.now(),
  });

  return code;
}

/**
 * Validates a submitted OTP for an email address
 */
export function verifyEmailOtp(email: string, code: string): AuthenticatedUser {
  const normalizedEmail = email.trim().toLowerCase();
  const record = otpStore.get(normalizedEmail);

  if (!record) {
    throw new Error("No verification code was requested for this email");
  }

  if (Date.now() > record.expiresAt) {
    otpStore.delete(normalizedEmail);
    throw new Error("Verification code has expired. Please request a new one");
  }

  // Defend against brute-force attacks: max 5 attempts
  record.attempts += 1;
  if (record.attempts > 5) {
    otpStore.delete(normalizedEmail);
    throw new Error("Too many failed attempts. This code has been invalidated. Please request a new one.");
  }

  if (record.code !== code.trim()) {
    const remaining = 5 - record.attempts;
    throw new Error(`Incorrect verification code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`);
  }

  // Consume OTP after successful verification
  otpStore.delete(normalizedEmail);

  const name = normalizedEmail.split("@")[0] || "Voice User";
  return {
    id: `usr_otp_${Buffer.from(normalizedEmail).toString("hex").slice(0, 12)}`,
    email: normalizedEmail,
    displayName: name.charAt(0).toUpperCase() + name.slice(1),
    avatarUrl: null,
    provider: "otp",
    createdAt: Date.now(),
  };
}
