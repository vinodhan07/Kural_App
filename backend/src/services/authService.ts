import crypto from "crypto";
import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import { env } from "../config/env.js";
import { getDb } from "../db/client.js";
import { runMigrations } from "../db/migrate.js";
import { getSupabaseClient, shouldUseSupabaseCore } from "../db/supabase.js";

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
  const normalizedEmail = input.email.trim().toLowerCase();

  if (shouldUseSupabaseCore()) {
    const sb = getSupabaseClient();
    const { data: existing, error: lookupErr } = await sb
      .from("users")
      .select("id, email, display_name, avatar_url, provider, role, plan, created_at")
      .eq("email", normalizedEmail)
      .maybeSingle();
    if (lookupErr) throw new Error(`Supabase user lookup failed: ${lookupErr.message}`);

    if (existing) {
      return {
        id: String(existing.id),
        email: String(existing.email),
        displayName: String(existing.display_name),
        avatarUrl: existing.avatar_url ? String(existing.avatar_url) : null,
        provider: String(existing.provider) as AuthenticatedUser["provider"],
        role: existing.role === "admin" ? "admin" : "user",
        plan: existing.plan === "pro" ? "pro" : "free",
        createdAt: Number(existing.created_at),
      };
    }

    const now = Date.now();
    const { error: insertErr } = await sb.from("users").insert({
      id: input.id,
      email: normalizedEmail,
      display_name: input.displayName,
      avatar_url: input.avatarUrl ?? null,
      provider: input.provider,
      role: "user",
      plan: "free",
      created_at: now,
    });
    if (insertErr) throw new Error(`Supabase user insert failed: ${insertErr.message}`);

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

  await runMigrations();
  const db = getDb();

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
  const rawToken = crypto.randomBytes(48).toString("base64url");
  const tokenHash = sha256(rawToken);
  const now = Date.now();
  const expiresAt = now + 30 * 24 * 60 * 60 * 1000; // 30 days

  if (shouldUseSupabaseCore()) {
    const { error } = await getSupabaseClient().from("refresh_tokens").insert({
      id: crypto.randomUUID(),
      user_id: userId,
      token_hash: tokenHash,
      expires_at: expiresAt,
      created_at: now,
    });
    if (error) throw new Error(`Supabase refresh token insert failed: ${error.message}`);
    return rawToken;
  }

  await runMigrations();
  const db = getDb();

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
  const tokenHash = sha256(rawToken);
  const now = Date.now();

  if (shouldUseSupabaseCore()) {
    const sb = getSupabaseClient();
    const { data: rtRow, error } = await sb
      .from("refresh_tokens")
      .select("id, user_id, expires_at, revoked_at")
      .eq("token_hash", tokenHash)
      .maybeSingle();
    if (error || !rtRow) throw new Error("Invalid refresh token");

    if (rtRow.revoked_at !== null && rtRow.revoked_at !== undefined) {
      await sb
        .from("refresh_tokens")
        .update({ revoked_at: now })
        .eq("user_id", rtRow.user_id)
        .is("revoked_at", null);
      throw new Error("Refresh token has been revoked");
    }
    if (Number(rtRow.expires_at) < now) {
      throw new Error("Refresh token expired");
    }

    await sb.from("refresh_tokens").update({ revoked_at: now }).eq("id", rtRow.id);
    const { data: uRow, error: uErr } = await sb
      .from("users")
      .select("id, email, display_name, avatar_url, provider, role, plan, created_at")
      .eq("id", rtRow.user_id)
      .single();
    if (uErr || !uRow) throw new Error("User not found");

    const user: AuthenticatedUser = {
      id: String(uRow.id),
      email: String(uRow.email),
      displayName: String(uRow.display_name),
      avatarUrl: uRow.avatar_url ? String(uRow.avatar_url) : null,
      provider: String(uRow.provider) as AuthenticatedUser["provider"],
      role: uRow.role === "admin" ? "admin" : "user",
      plan: uRow.plan === "pro" ? "pro" : "free",
      createdAt: Number(uRow.created_at),
    };
    const token = signUserToken(user);
    const refreshToken = await issueRefreshToken(user.id);
    return { token, refreshToken, user };
  }

  await runMigrations();
  const db = getDb();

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
  if (shouldUseSupabaseCore()) {
    await getSupabaseClient()
      .from("refresh_tokens")
      .update({ revoked_at: Date.now() })
      .eq("token_hash", sha256(rawToken))
      .is("revoked_at", null);
    return;
  }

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

export async function verifyGoogleAccessToken(accessToken: string): Promise<AuthenticatedUser> {
  const tokenInfoRes = await fetch(
    `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(accessToken)}`
  );
  if (!tokenInfoRes.ok) {
    throw new Error("Invalid Google access token");
  }
  const tokenInfo = (await tokenInfoRes.json()) as {
    aud?: string;
    azp?: string;
    sub?: string;
    email?: string;
    email_verified?: string | boolean;
  };

  if (env.GOOGLE_CLIENT_ID) {
    const clientMatch = tokenInfo.aud === env.GOOGLE_CLIENT_ID || tokenInfo.azp === env.GOOGLE_CLIENT_ID;
    if (!clientMatch) {
      throw new Error("Google access token client mismatch");
    }
  }

  const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!userInfoRes.ok) {
    throw new Error("Could not retrieve Google user info");
  }
  const info = (await userInfoRes.json()) as {
    sub?: string;
    email?: string;
    name?: string;
    picture?: string;
  };

  if (!info.email) {
    throw new Error("Google account email is missing");
  }

  return upsertUser({
    id: `usr_${info.sub || tokenInfo.sub || Date.now()}`,
    email: info.email,
    displayName: info.name || info.email.split("@")[0] || "Google User",
    avatarUrl: info.picture || null,
    provider: "google",
  });
}

export async function generateEmailOtp(email: string): Promise<string> {
  const normalizedEmail = email.trim().toLowerCase();
  const now = Date.now();

  if (shouldUseSupabaseCore()) {
    const sb = getSupabaseClient();
    const { data: existing } = await sb
      .from("otp_codes")
      .select("last_requested_at")
      .eq("email", normalizedEmail)
      .maybeSingle();

    if (existing) {
      const lastRequestedAt = Number(existing.last_requested_at);
      if (now - lastRequestedAt < 30 * 1000) {
        const waitSecs = Math.ceil((30 * 1000 - (now - lastRequestedAt)) / 1000);
        throw new Error(`Please wait ${waitSecs} seconds before requesting a new code.`);
      }
    }

    const code = crypto.randomInt(100000, 999999).toString();
    const codeHash = sha256(code);
    const expiresAt = now + 10 * 60 * 1000;

    const { error } = await sb.from("otp_codes").upsert(
      {
        email: normalizedEmail,
        code_hash: codeHash,
        expires_at: expiresAt,
        attempts: 0,
        last_requested_at: now,
      },
      { onConflict: "email" }
    );
    if (error) throw new Error(`Supabase OTP upsert failed: ${error.message}`);
    return code;
  }

  await runMigrations();
  const db = getDb();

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
  const normalizedEmail = email.trim().toLowerCase();
  const now = Date.now();

  if (shouldUseSupabaseCore()) {
    const sb = getSupabaseClient();
    const { data: record } = await sb
      .from("otp_codes")
      .select("code_hash, expires_at, attempts")
      .eq("email", normalizedEmail)
      .maybeSingle();

    if (!record) throw new Error("Invalid verification code");
    if (now > Number(record.expires_at)) {
      await sb.from("otp_codes").delete().eq("email", normalizedEmail);
      throw new Error("Verification code has expired. Please request a new one");
    }

    const nextAttempts = Number(record.attempts) + 1;
    if (nextAttempts > 5) {
      await sb.from("otp_codes").delete().eq("email", normalizedEmail);
      throw new Error("Too many failed attempts. Please request a new code.");
    }

    if (String(record.code_hash) !== sha256(code.trim())) {
      await sb.from("otp_codes").update({ attempts: nextAttempts }).eq("email", normalizedEmail);
      throw new Error("Invalid verification code");
    }

    await sb.from("otp_codes").delete().eq("email", normalizedEmail);
    const name = normalizedEmail.split("@")[0] || "Voice User";
    return upsertUser({
      id: `usr_otp_${sha256(normalizedEmail).slice(0, 12)}`,
      email: normalizedEmail,
      displayName: name.charAt(0).toUpperCase() + name.slice(1),
      avatarUrl: null,
      provider: "otp",
    });
  }

  await runMigrations();
  const db = getDb();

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

export async function getUserProfile(userId: string): Promise<AuthenticatedUser | null> {
  if (shouldUseSupabaseCore()) {
    const sb = getSupabaseClient();
    const { data, error } = await sb
      .from("users")
      .select("id, email, display_name, avatar_url, provider, role, plan, created_at")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      throw new Error(`Supabase getUserProfile failed: ${error.message}`);
    }
    if (!data) {
      return null;
    }
    return {
      id: String(data.id),
      email: String(data.email),
      displayName: String(data.display_name),
      avatarUrl: data.avatar_url ? String(data.avatar_url) : null,
      provider: String(data.provider) as "google" | "otp" | "guest",
      role: (data.role === "admin" ? "admin" : "user") as "user" | "admin",
      plan: (data.plan === "pro" ? "pro" : "free") as "free" | "pro",
      createdAt: Number(data.created_at),
    };
  }

  await runMigrations();
  const db = getDb();
  const rowRes = await db.execute({
    sql: `SELECT id, email, display_name, avatar_url, provider, role, plan, created_at FROM users WHERE id = ?`,
    args: [userId],
  });
  if (rowRes.rows.length === 0) {
    return null;
  }
  const row = rowRes.rows[0];
  return {
    id: String(row.id),
    email: String(row.email),
    displayName: String(row.display_name),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
    provider: String(row.provider) as "google" | "otp" | "guest",
    role: (row.role === "admin" ? "admin" : "user") as "user" | "admin",
    plan: (row.plan === "pro" ? "pro" : "free") as "free" | "pro",
    createdAt: Number(row.created_at),
  };
}

export async function updateUserDisplayName(
  userId: string,
  displayName: string
): Promise<AuthenticatedUser | null> {
  if (shouldUseSupabaseCore()) {
    const sb = getSupabaseClient();
    const { data, error } = await sb
      .from("users")
      .update({ display_name: displayName })
      .eq("id", userId)
      .select("id, email, display_name, avatar_url, provider, role, plan, created_at")
      .maybeSingle();

    if (error) {
      throw new Error(`Supabase updateUserDisplayName failed: ${error.message}`);
    }
    if (!data) {
      return null;
    }
    return {
      id: String(data.id),
      email: String(data.email),
      displayName: String(data.display_name),
      avatarUrl: data.avatar_url ? String(data.avatar_url) : null,
      provider: String(data.provider) as "google" | "otp" | "guest",
      role: (data.role === "admin" ? "admin" : "user") as "user" | "admin",
      plan: (data.plan === "pro" ? "pro" : "free") as "free" | "pro",
      createdAt: Number(data.created_at),
    };
  }

  await runMigrations();
  const db = getDb();

  await db.execute({
    sql: `UPDATE users SET display_name = ? WHERE id = ?`,
    args: [displayName, userId],
  });

  const userRes = await db.execute({
    sql: `SELECT id, email, display_name, avatar_url, provider, role, plan, created_at FROM users WHERE id = ?`,
    args: [userId],
  });

  const row = userRes.rows[0];
  if (!row) {
    return null;
  }

  return {
    id: String(row.id),
    email: String(row.email),
    displayName: String(row.display_name),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
    provider: String(row.provider) as "google" | "otp" | "guest",
    role: (row.role === "admin" ? "admin" : "user") as "user" | "admin",
    plan: (row.plan === "pro" ? "pro" : "free") as "free" | "pro",
    createdAt: Number(row.created_at),
  };
}

export async function getUserAccountStats(
  userId: string
): Promise<{ daysUsed: number; createdAt: number; totalApiCalls: number }> {
  if (shouldUseSupabaseCore()) {
    const sb = getSupabaseClient();
    const { data: userRow, error: userError } = await sb
      .from("users")
      .select("created_at")
      .eq("id", userId)
      .maybeSingle();

    if (userError) {
      throw new Error(`Supabase getUserAccountStats (users) failed: ${userError.message}`);
    }

    const createdAt = userRow?.created_at ? Number(userRow.created_at) : Date.now();
    const daysUsed = Math.max(1, Math.ceil((Date.now() - createdAt) / (24 * 60 * 60 * 1000)));

    const { count, error: usageError } = await sb
      .from("usage_events")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId);

    if (usageError) {
      throw new Error(`Supabase getUserAccountStats (usage_events) failed: ${usageError.message}`);
    }

    return {
      daysUsed,
      createdAt,
      totalApiCalls: count ?? 0,
    };
  }

  await runMigrations();
  const db = getDb();
  const userRes = await db.execute({
    sql: `SELECT created_at FROM users WHERE id = ?`,
    args: [userId],
  });
  const createdAt = userRes.rows.length > 0 ? Number(userRes.rows[0].created_at) : Date.now();
  const daysUsed = Math.max(1, Math.ceil((Date.now() - createdAt) / (24 * 60 * 60 * 1000)));

  const usageRes = await db.execute({
    sql: `SELECT COUNT(*) AS calls, COALESCE(SUM(output_tokens), 0) AS outputTokens FROM usage_events WHERE user_id = ?`,
    args: [userId],
  });

  return {
    daysUsed,
    createdAt,
    totalApiCalls: Number(usageRes.rows[0]?.calls ?? 0),
  };
}
