import crypto from "crypto";
import { getDb } from "../db/client.js";
import { runMigrations } from "../db/migrate.js";
import { logJson } from "./logger.js";

export interface LlmTraceEvent {
  userId: string;
  requestId?: string;
  feature: string;
  model: string;
  promptVersion: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  latencyMs: number;
  cached: boolean;
  fallbackUsed: boolean;
  injectionFlagged: boolean;
}

export async function traceLlmCall(event: LlmTraceEvent): Promise<void> {
  logJson(event.injectionFlagged ? "warn" : "info", "llm_call", {
    requestId: event.requestId,
    userId: event.userId,
    feature: event.feature,
    model: event.model,
    promptVersion: event.promptVersion,
    inputTokens: event.inputTokens,
    outputTokens: event.outputTokens,
    costUsd: event.costUsd,
    latencyMs: event.latencyMs,
    cached: event.cached,
    fallbackUsed: event.fallbackUsed,
    injectionFlagged: event.injectionFlagged,
  });

  try {
    await runMigrations();
    const db = getDb();
    await db.execute({
      sql: `INSERT INTO usage_events (
        id, user_id, feature, model, prompt_version,
        input_tokens, output_tokens, cost_usd, latency_ms,
        cached, fallback_used, injection_flagged, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        crypto.randomUUID(),
        event.userId,
        event.feature,
        event.model,
        event.promptVersion,
        event.inputTokens,
        event.outputTokens,
        event.costUsd,
        event.latencyMs,
        event.cached ? 1 : 0,
        event.fallbackUsed ? 1 : 0,
        event.injectionFlagged ? 1 : 0,
        Date.now(),
      ],
    });
  } catch (err) {
    logJson("error", "llm_trace_persist_failed", {
      error: err instanceof Error ? err.message : String(err),
    });
  }
}
