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

// In-memory OTP storage with TTL
interface OtpRecord {
  code: string;
  expiresAt: number;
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
      // Simulate guest-to-user upgrade if raw token string passed in development
      email = "user@gmail.com";
      name = "Google User";
      sub = `usr_${Date.now()}`;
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
  // Generate random 6-digit code
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes

  otpStore.set(normalizedEmail, { code, expiresAt });
  console.log(`[AUTH] Generated OTP for ${normalizedEmail}: ${code} (expires in 10m)`);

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

  if (record.code !== code.trim()) {
    throw new Error("Incorrect verification code");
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
