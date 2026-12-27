import crypto from "crypto";
import { getDb } from "../db/client.js";
import { runMigrations } from "../db/migrate.js";
import { SessionMode, VoiceAgentOutput } from "../schemas/voiceAgent.js";
import { gatewayRunVoiceAgent } from "../llm/gateway.js";
import { logJson } from "../observability/logger.js";

export type JobStatus = "queued" | "processing" | "completed" | "failed";

export interface JobRecord {
  id: string;
  userId: string;
  status: JobStatus;
  mode: SessionMode;
  result: VoiceAgentOutput | null;
  errorMessage: string | null;
  attempts: number;
  createdAt: number;
  updatedAt: number;
}

const JOB_TIMEOUT_MS = 30_000;
const MAX_ATTEMPTS = 2;

export async function enqueueTransformJob(params: {
  userId: string;
  mode: SessionMode;
  text: string;
  idempotencyKey?: string;
  requestId?: string;
}): Promise<{ id: string; status: JobStatus }> {
  await runMigrations();
  const db = getDb();
  const now = Date.now();

  if (params.idempotencyKey) {
    const existing = await db.execute({
      sql: `SELECT id, status FROM jobs WHERE user_id = ? AND idempotency_key = ?`,
      args: [params.userId, params.idempotencyKey],
    });
    if (existing.rows.length > 0) {
      return {
        id: String(existing.rows[0].id),
        status: String(existing.rows[0].status) as JobStatus,
      };
    }
  }

  const jobId = `job_${crypto.randomUUID()}`;
  await db.execute({
    sql: `INSERT INTO jobs (id, user_id, idempotency_key, status, mode, input_text, attempts, created_at, updated_at)
          VALUES (?, ?, ?, 'queued', ?, ?, 0, ?, ?)`,
    args: [
      jobId,
      params.userId,
      params.idempotencyKey ?? null,
      params.mode,
      params.text,
      now,
      now,
    ],
  });

  // Schedule asynchronous background execution
  setImmediate(() => {
    processJobWithRetry(jobId, params.userId, params.mode, params.text, params.requestId).catch(
      (err) =>
        logJson("error", "job_processing_failed", {
          jobId,
          message: err instanceof Error ? err.message : String(err),
        })
    );
  });

  return { id: jobId, status: "queued" };
}

async function processJobWithRetry(
  jobId: string,
  userId: string,
  mode: SessionMode,
  text: string,
  requestId?: string
): Promise<void> {
  const db = getDb();

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    await db.execute({
      sql: `UPDATE jobs SET status = 'processing', attempts = ?, updated_at = ? WHERE id = ?`,
      args: [attempt, Date.now(), jobId],
    });

    try {
      const result = await Promise.race([
        gatewayRunVoiceAgent({ rawText: text, mode, userId, requestId }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("Job execution timed out")), JOB_TIMEOUT_MS)
        ),
      ]);

      await db.execute({
        sql: `UPDATE jobs SET status = 'completed', result_json = ?, updated_at = ? WHERE id = ?`,
        args: [JSON.stringify(result.output), Date.now(), jobId],
      });
      return;
    } catch (err) {
      if (attempt === MAX_ATTEMPTS) {
        await db.execute({
          sql: `UPDATE jobs SET status = 'failed', error_message = ?, updated_at = ? WHERE id = ?`,
          args: [
            err instanceof Error ? err.message : "Job failed",
            Date.now(),
            jobId,
          ],
        });
      }
    }
  }
}

export async function getJobForUser(
  jobId: string,
  userId: string
): Promise<JobRecord | null> {
  await runMigrations();
  const db = getDb();

  // Always scope by user_id to prevent cross-user IDOR
  const res = await db.execute({
    sql: `SELECT id, user_id, status, mode, result_json, error_message, attempts, created_at, updated_at
          FROM jobs WHERE id = ? AND user_id = ?`,
    args: [jobId, userId],
  });

  if (res.rows.length === 0) return null;
  const row = res.rows[0];
  return {
    id: String(row.id),
    userId: String(row.user_id),
    status: String(row.status) as JobStatus,
    mode: String(row.mode) as SessionMode,
    result: row.result_json ? (JSON.parse(String(row.result_json)) as VoiceAgentOutput) : null,
    errorMessage: row.error_message ? String(row.error_message) : null,
    attempts: Number(row.attempts),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}
