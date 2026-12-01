import crypto from "crypto";
import { getDb } from "../db/client.js";
import { runMigrations } from "../db/migrate.js";
import { env } from "../config/env.js";
import { SessionMode, VoiceAgentOutput } from "../schemas/voiceAgent.js";

export function buildCacheKey(params: {
  userId: string;
  mode: SessionMode;
  promptVersion: string;
  rawText: string;
}): string {
  const inputHash = crypto
    .createHash("sha256")
    .update(`${params.mode}:${params.rawText.trim()}`)
    .digest("hex");
  return `${params.userId}:${params.promptVersion}:${params.mode}:${inputHash}`;
}

export async function getCachedVoiceOutput(cacheKey: string): Promise<VoiceAgentOutput | null> {
  await runMigrations();
  const db = getDb();
  const now = Date.now();

  const res = await db.execute({
    sql: `SELECT payload_json, expires_at FROM response_cache WHERE cache_key = ?`,
    args: [cacheKey],
  });

  if (res.rows.length === 0) return null;

  const row = res.rows[0];
  if (Number(row.expires_at) < now) {
    await db.execute({ sql: `DELETE FROM response_cache WHERE cache_key = ?`, args: [cacheKey] });
    return null;
  }

  try {
    return JSON.parse(String(row.payload_json)) as VoiceAgentOutput;
  } catch {
    return null;
  }
}

export async function setCachedVoiceOutput(params: {
  cacheKey: string;
  userId: string;
  model: string;
  promptVersion: string;
  output: VoiceAgentOutput;
}): Promise<void> {
  await runMigrations();
  const db = getDb();
  const now = Date.now();
  const expiresAt = now + env.CACHE_TTL_SECONDS * 1000;

  await db.execute({
    sql: `INSERT INTO response_cache (cache_key, user_id, model, prompt_version, payload_json, expires_at, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(cache_key) DO UPDATE SET
            payload_json = excluded.payload_json,
            expires_at = excluded.expires_at`,
    args: [
      params.cacheKey,
      params.userId,
      params.model,
      params.promptVersion,
      JSON.stringify(params.output),
      expiresAt,
      now,
    ],
  });
}
