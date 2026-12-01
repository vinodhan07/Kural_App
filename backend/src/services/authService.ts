import crypto from "crypto";
import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import { env } from "../config/env.js";
import { getDb } from "../db/client.js";
import { runMigrations } from "../db/migrate.js";

const googleClient = new OAuth2Client(env.GOOGLE_CLIENT_ID);

export interface AuthenticatedUser {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string | null;
  provider: "google" | "otp" | "guest";
  role: "user" | "admin";
  plan: "free" | "pro";
  createdAt: number;
}

function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function signUserToken(user: AuthenticatedUser): string {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      name: user.displayName,
      provider: user.provider,
      role: user.role,
      plan: user.plan,
    },
    env.JWT_SECRET,
    { expiresIn: "15m" }
  );
}

export async function upsertUser(input: {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string | null;
  provider: "google" | "otp" | "guest";
}): Promise<AuthenticatedUser> {
  await runMigrations();
  const db = getDb();
  const normalizedEmail = input.email.trim().toLowerCase();

  const existing = await db.execute({
    sql: `SELECT id, email, display_name, avatar_url, provider, role, plan, created_at FROM users WHERE email = ?`,
    args: [normalizedEmail],
  });

  if (existing.rows.length > 0) {
    const row = existing.rows[0];
    return {
      id: String(row.id),
      email: String(row.email),
      displayName: String(row.display_name),
      avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
      provider: String(row.provider) as AuthenticatedUser["provider"],
      role: row.role === "admin" ? "admin" : "user",
      plan: row.plan === "pro" ? "pro" : "free",
      createdAt: Number(row.created_at),
    };
  }

  const now = Date.now();
  await db.execute({
    sql: `INSERT INTO users (id, email, display_name, avatar_url, provider, role, plan, created_at)
          VALUES (?, ?, ?, ?, ?, 'user', 'free', ?)`,
    args: [
      input.id,
      normalizedEmail,
      input.displayName,
      input.avatarUrl ?? null,
      input.provider,
      now,
    ],
  });

  return {
    id: input.id,
    email: normalizedEmail,
    displayName: input.displayName,
    avatarUrl: input.avatarUrl ?? null,
    provider: input.provider,
    role: "user",
    plan: "free",
    createdAt: now,
  };
}

export async function issueRefreshToken(userId: string): Promise<string> {
  await runMigrations();
  const db = getDb();
  const rawToken = crypto.randomBytes(48).toString("base64url");
  const tokenHash = sha256(rawToken);
  const now = Date.now();
  const expiresAt = now + 30 * 24 * 60 * 60 * 1000; // 30 days

  await db.execute({
    sql: `INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at, created_at)
          VALUES (?, ?, ?, ?, ?)`,
    args: [crypto.randomUUID(), userId, tokenHash, expiresAt, now],
  });

  return rawToken;
}

export async function rotateRefreshToken(rawToken: string): Promise<{
  token: string;
  refreshToken: string;
  user: AuthenticatedUser;
}> {
  await runMigrations();
  const db = getDb();
  const tokenHash = sha256(rawToken);
  const now = Date.now();

  const res = await db.execute({
    sql: `SELECT rt.id AS rt_id, rt.user_id, rt.expires_at, rt.revoked_at,
                 u.email, u.display_name, u.avatar_url, u.provider, u.role, u.plan, u.created_at
          FROM refresh_tokens rt
          JOIN users u ON u.id = rt.user_id
          WHERE rt.token_hash = ?`,
    args: [tokenHash],
  });

  if (res.rows.length === 0) {
    throw new Error("Invalid refresh token");
  }

  const row = res.rows[0];
  if (row.revoked_at !== null && row.revoked_at !== undefined) {
    // Reuse detection: revoke all refresh tokens for this user
    await db.execute({
      sql: `UPDATE refresh_tokens SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL`,
      args: [now, String(row.user_id)],
    });
    throw new Error("Refresh token has been revoked");
  }

  if (Number(row.expires_at) < now) {
    throw new Error("Refresh token expired");
  }

  // Revoke old token and issue new pair
  await db.execute({
    sql: `UPDATE refresh_tokens SET revoked_at = ? WHERE id = ?`,
    args: [now, String(row.rt_id)],
  });

  const user: AuthenticatedUser = {
    id: String(row.user_id),
    email: String(row.email),
    displayName: String(row.display_name),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
    provider: String(row.provider) as AuthenticatedUser["provider"],
    role: row.role === "admin" ? "admin" : "user",
    plan: row.plan === "pro" ? "pro" : "free",
    createdAt: Number(row.created_at),
  };

  const token = signUserToken(user);
  const refreshToken = await issueRefreshToken(user.id);
  return { token, refreshToken, user };
}

export async function revokeRefreshToken(rawToken: string): Promise<void> {
  await runMigrations();
  const db = getDb();
  await db.execute({
    sql: `UPDATE refresh_tokens SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL`,
    args: [Date.now(), sha256(rawToken)],
  });
}

export async function verifyGoogleToken(idToken: string): Promise<AuthenticatedUser> {
  let email = "";
  let name = "Google User";
  let picture: string | null = null;
  let sub = "";

  if (env.GOOGLE_CLIENT_ID) {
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
  } else if (env.NODE_ENV !== "production") {
    const decoded = jwt.decode(idToken) as Record<string, unknown> | null;
    if (decoded && typeof decoded.email === "string") {
      email = decoded.email;
      name = (decoded.name as string) || email.split("@")[0];
      picture = (decoded.picture as string) || null;
      sub = (decoded.sub as string) || `google_${Date.now()}`;
    } else {
      throw new Error("Invalid or unverified Google token");
    }
  } else {
    throw new Error("GOOGLE_CLIENT_ID is required in production");
  }

  return upsertUser({
    id: `usr_${sub}`,
    email,
    displayName: name,
    avatarUrl: picture,
    provider: "google",
  });
}

export async function generateEmailOtp(email: string): Promise<string> {
  await runMigrations();
  const db = getDb();
  const normalizedEmail = email.trim().toLowerCase();
  const now = Date.now();

  const existing = await db.execute({
    sql: `SELECT last_requested_at FROM otp_codes WHERE email = ?`,
    args: [normalizedEmail],
  });

  if (existing.rows.length > 0) {
    const lastRequestedAt = Number(existing.rows[0].last_requested_at);
    if (now - lastRequestedAt < 30 * 1000) {
      const waitSecs = Math.ceil((30 * 1000 - (now - lastRequestedAt)) / 1000);
      throw new Error(`Please wait ${waitSecs} seconds before requesting a new code.`);
    }
  }

  const code = crypto.randomInt(100000, 999999).toString();
  const codeHash = sha256(code);
  const expiresAt = now + 10 * 60 * 1000;

  await db.execute({
    sql: `INSERT INTO otp_codes (email, code_hash, expires_at, attempts, last_requested_at)
          VALUES (?, ?, ?, 0, ?)
          ON CONFLICT(email) DO UPDATE SET
            code_hash = excluded.code_hash,
            expires_at = excluded.expires_at,
            attempts = 0,
            last_requested_at = excluded.last_requested_at`,
    args: [normalizedEmail, codeHash, expiresAt, now],
  });

  return code;
}

export async function verifyEmailOtp(email: string, code: string): Promise<AuthenticatedUser> {
  await runMigrations();
  const db = getDb();
  const normalizedEmail = email.trim().toLowerCase();
  const now = Date.now();

  const res = await db.execute({
    sql: `SELECT code_hash, expires_at, attempts FROM otp_codes WHERE email = ?`,
    args: [normalizedEmail],
  });

  if (res.rows.length === 0) {
    throw new Error("Invalid verification code");
  }

  const record = res.rows[0];
  if (now > Number(record.expires_at)) {
    await db.execute({ sql: `DELETE FROM otp_codes WHERE email = ?`, args: [normalizedEmail] });
    throw new Error("Verification code has expired. Please request a new one");
  }

  const nextAttempts = Number(record.attempts) + 1;
  if (nextAttempts > 5) {
    await db.execute({ sql: `DELETE FROM otp_codes WHERE email = ?`, args: [normalizedEmail] });
    throw new Error("Too many failed attempts. Please request a new code.");
  }

  if (String(record.code_hash) !== sha256(code.trim())) {
    await db.execute({
      sql: `UPDATE otp_codes SET attempts = ? WHERE email = ?`,
      args: [nextAttempts, normalizedEmail],
    });
    throw new Error("Invalid verification code");
  }

  await db.execute({ sql: `DELETE FROM otp_codes WHERE email = ?`, args: [normalizedEmail] });

  const name = normalizedEmail.split("@")[0] || "Voice User";
  return upsertUser({
    id: `usr_otp_${sha256(normalizedEmail).slice(0, 12)}`,
    email: normalizedEmail,
    displayName: name.charAt(0).toUpperCase() + name.slice(1),
    avatarUrl: null,
    provider: "otp",
  });
}
