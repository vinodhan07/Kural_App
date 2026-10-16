import { DEFAULT_CATEGORY, isValidCategory, NoteCategory } from "@/constants/categories";
import { deleteAudioFile } from "./audioStorage";
import { getDb } from "./db";

export type VoiceNote = {
  id: number;
  text: string;
  createdAt: number;
  durationMs: number;
  expansionsApplied: number;
  audioUri: string | null;
  category: NoteCategory;
};

type NoteRow = {
  id: number;
  text: string;
  created_at: number;
  duration_ms: number;
  expansions_applied: number;
  audio_uri: string | null;
  category: string | null;
};

function mapRowToVoiceNote(row: NoteRow): VoiceNote {
  return {
    id: row.id,
    text: row.text,
    createdAt: row.created_at,
    durationMs: row.duration_ms,
    expansionsApplied: row.expansions_applied,
    audioUri: row.audio_uri ?? null,
    category: isValidCategory(row.category) ? row.category : DEFAULT_CATEGORY,
  };
}

export type SaveNoteOptions = {
  text: string;
  durationMs?: number;
  expansionsApplied?: number;
  audioUri?: string | null;
  category?: NoteCategory;
};

export async function saveNote(
  optionsOrText: string | SaveNoteOptions,
  durationMs = 0,
  expansionsApplied = 0,
  audioUri: string | null = null,
  category: NoteCategory = DEFAULT_CATEGORY
): Promise<VoiceNote> {
  const db = await getDb();
  const createdAt = Date.now();

  let text: string;
  let finalDurationMs = durationMs;
  let finalExpansions = expansionsApplied;
  let finalAudioUri = audioUri;
  let finalCategory = category;

  if (typeof optionsOrText === "object" && optionsOrText !== null) {
    text = optionsOrText.text;
    finalDurationMs = optionsOrText.durationMs ?? 0;
    finalExpansions = optionsOrText.expansionsApplied ?? 0;
    finalAudioUri = optionsOrText.audioUri ?? null;
    finalCategory = optionsOrText.category ?? DEFAULT_CATEGORY;
  } else {
    text = optionsOrText;
  }

  const result = await db.runAsync(
    `INSERT INTO notes (text, created_at, duration_ms, expansions_applied, audio_uri, category)
     VALUES (?, ?, ?, ?, ?, ?)`,
    text,
    createdAt,
    finalDurationMs,
    finalExpansions,
    finalAudioUri,
    finalCategory
  );

  return {
    id: result.lastInsertRowId,
    text,
    createdAt,
    durationMs: finalDurationMs,
    expansionsApplied: finalExpansions,
    audioUri: finalAudioUri,
    category: finalCategory,
  };
}

export type ListNotesFilter = {
  category?: NoteCategory | "All";
  searchQuery?: string;
};

export async function listNotes(filter?: ListNotesFilter): Promise<VoiceNote[]> {
  const db = await getDb();
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filter?.category && filter.category !== "All") {
    conditions.push("category = ?");
    params.push(filter.category);
  }

  if (filter?.searchQuery && filter.searchQuery.trim().length > 0) {
    conditions.push("text LIKE ?");
    params.push(`%${filter.searchQuery.trim()}%`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const query = `
    SELECT id, text, created_at, duration_ms, expansions_applied, audio_uri, category
    FROM notes
    ${whereClause}
    ORDER BY created_at DESC
  `;

  const rows = await db.getAllAsync<NoteRow>(query, ...params);
  return rows.map(mapRowToVoiceNote);
}

export async function updateNoteCategory(id: number, category: NoteCategory): Promise<void> {
  const db = await getDb();
  await db.runAsync("UPDATE notes SET category = ? WHERE id = ?", category, id);
}

export async function updateNote(
  id: number,
  updates: { text?: string; category?: NoteCategory }
): Promise<void> {
  const db = await getDb();
  if (updates.text !== undefined && updates.category !== undefined) {
    await db.runAsync(
      "UPDATE notes SET text = ?, category = ? WHERE id = ?",
      updates.text,
      updates.category,
      id
    );
  } else if (updates.text !== undefined) {
    await db.runAsync("UPDATE notes SET text = ? WHERE id = ?", updates.text, id);
  } else if (updates.category !== undefined) {
    await db.runAsync("UPDATE notes SET category = ? WHERE id = ?", updates.category, id);
  }
}

export async function deleteNote(id: number): Promise<void> {
  const db = await getDb();

  // Clean up associated audio file first to prevent storage leakage
  const existing = await db.getFirstAsync<{ audio_uri: string | null }>(
    "SELECT audio_uri FROM notes WHERE id = ?",
    id
  );

  if (existing?.audio_uri) {
    await deleteAudioFile(existing.audio_uri);
  }

  await db.runAsync("DELETE FROM notes WHERE id = ?", id);
}

export async function clearNotes(): Promise<void> {
  const db = await getDb();
  const notesWithAudio = await db.getAllAsync<{ audio_uri: string | null }>(
    "SELECT audio_uri FROM notes WHERE audio_uri IS NOT NULL"
  );

  for (const row of notesWithAudio) {
    if (row.audio_uri) {
      await deleteAudioFile(row.audio_uri);
    }
  }

  await db.runAsync("DELETE FROM notes");
}
