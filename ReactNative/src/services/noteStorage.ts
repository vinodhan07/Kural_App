import { getDb } from "./db";

export type VoiceNote = {
  id: number;
  text: string;
  createdAt: number;
};

export async function saveNote(text: string): Promise<VoiceNote> {
  const db = await getDb();
  const createdAt = Date.now();
  const result = await db.runAsync(
    "INSERT INTO notes (text, created_at) VALUES (?, ?)",
    text,
    createdAt
  );
  return { id: result.lastInsertRowId, text, createdAt };
}

export async function listNotes(): Promise<VoiceNote[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ id: number; text: string; created_at: number }>(
    "SELECT id, text, created_at FROM notes ORDER BY created_at DESC"
  );
  return rows.map((row) => ({ id: row.id, text: row.text, createdAt: row.created_at }));
}

export async function deleteNote(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync("DELETE FROM notes WHERE id = ?", id);
}

export async function clearNotes(): Promise<void> {
  const db = await getDb();
  await db.runAsync("DELETE FROM notes");
}
