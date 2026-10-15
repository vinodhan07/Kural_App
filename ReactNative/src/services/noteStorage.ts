import { getDb } from "./db";

export type VoiceNote = {
  id: number;
  text: string;
  createdAt: number;
  durationMs: number;
  expansionsApplied: number;
};

export async function saveNote(
  text: string,
  durationMs = 0,
  expansionsApplied = 0
): Promise<VoiceNote> {
  const db = await getDb();
  const createdAt = Date.now();
  const result = await db.runAsync(
    "INSERT INTO notes (text, created_at, duration_ms, expansions_applied) VALUES (?, ?, ?, ?)",
    text,
    createdAt,
    durationMs,
    expansionsApplied
  );
  return { id: result.lastInsertRowId, text, createdAt, durationMs, expansionsApplied };
}

export async function listNotes(): Promise<VoiceNote[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: number;
    text: string;
    created_at: number;
    duration_ms: number;
    expansions_applied: number;
  }>("SELECT id, text, created_at, duration_ms, expansions_applied FROM notes ORDER BY created_at DESC");
  return rows.map((row) => ({
    id: row.id,
    text: row.text,
    createdAt: row.created_at,
    durationMs: row.duration_ms,
    expansionsApplied: row.expansions_applied,
  }));
}

export async function deleteNote(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync("DELETE FROM notes WHERE id = ?", id);
}

export async function clearNotes(): Promise<void> {
  const db = await getDb();
  await db.runAsync("DELETE FROM notes");
}
