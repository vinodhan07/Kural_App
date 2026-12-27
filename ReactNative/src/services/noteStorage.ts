import { DEFAULT_CATEGORY, isValidCategory, NoteCategory } from "@/constants/categories";
import { deleteAudioFile } from "./audioStorage";
import { getDb } from "./db";
import { getAppSettings } from "./settingsStorage";

function generateUuid(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export type SessionMode = "quick_clean" | "action" | "meeting" | "learning";

export interface ActionItem {
  id: string;
  text: string;
  completed: boolean;
}

export type VoiceNote = {
  id: number;
  text: string;
  createdAt: number;
  durationMs: number;
  expansionsApplied: number;
  audioUri: string | null;
  category: NoteCategory;
  mode: SessionMode;
  summary: string | null;
  actionItems: ActionItem[];
  keyPoints: string[];
  userId?: string;
};

type NoteRow = {
  id: number;
  text: string;
  created_at: number;
  duration_ms: number;
  expansions_applied: number;
  audio_uri: string | null;
  category: string | null;
  mode: string | null;
  summary: string | null;
  action_items: string | null;
  key_points: string | null;
  user_id?: string | null;
};

function isValidMode(val: unknown): val is SessionMode {
  return val === "quick_clean" || val === "action" || val === "meeting" || val === "learning";
}

function parseActionItems(raw: string | null | undefined): ActionItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item, idx) => {
      if (typeof item === "string") {
        return { id: `act_${idx}_${Date.now()}`, text: item, completed: false };
      }
      return {
        id: String(item.id || `act_${idx}_${Date.now()}`),
        text: String(item.text || ""),
        completed: Boolean(item.completed),
      };
    });
  } catch {
    return [];
  }
}

function parseKeyPoints(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function mapRowToVoiceNote(row: NoteRow): VoiceNote {
  return {
    id: row.id,
    text: row.text,
    createdAt: row.created_at,
    durationMs: row.duration_ms,
    expansionsApplied: row.expansions_applied,
    audioUri: row.audio_uri ?? null,
    category: isValidCategory(row.category) ? row.category : DEFAULT_CATEGORY,
    mode: isValidMode(row.mode) ? row.mode : "quick_clean",
    summary: row.summary ?? null,
    actionItems: parseActionItems(row.action_items),
    keyPoints: parseKeyPoints(row.key_points),
    userId: row.user_id ?? "guest",
  };
}

export type SaveNoteOptions = {
  text: string;
  durationMs?: number;
  expansionsApplied?: number;
  audioUri?: string | null;
  category?: NoteCategory;
  mode?: SessionMode;
  summary?: string | null;
  actionItems?: ActionItem[] | string[];
  keyPoints?: string[];
  userId?: string;
};

export async function saveNote(
  optionsOrText: string | SaveNoteOptions,
  durationMs = 0,
  expansionsApplied = 0,
  audioUri: string | null = null,
  category: NoteCategory = DEFAULT_CATEGORY,
  mode: SessionMode = "quick_clean",
  summary: string | null = null,
  actionItems: ActionItem[] | string[] = [],
  keyPoints: string[] = [],
  userId = "guest"
): Promise<VoiceNote> {
  const db = await getDb();
  const createdAt = Date.now();

  let text: string;
  let finalDurationMs = durationMs;
  let finalExpansions = expansionsApplied;
  let finalAudioUri = audioUri;
  let finalCategory = category;
  let finalMode = mode;
  let finalSummary = summary;
  let rawActionItems = actionItems;
  let finalKeyPoints = keyPoints;
  let finalUserId = userId;

  if (typeof optionsOrText === "object" && optionsOrText !== null) {
    text = optionsOrText.text;
    finalDurationMs = optionsOrText.durationMs ?? 0;
    finalExpansions = optionsOrText.expansionsApplied ?? 0;
    finalAudioUri = optionsOrText.audioUri ?? null;
    finalCategory = optionsOrText.category ?? DEFAULT_CATEGORY;
    finalMode = optionsOrText.mode ?? "quick_clean";
    finalSummary = optionsOrText.summary ?? null;
    rawActionItems = optionsOrText.actionItems ?? [];
    finalKeyPoints = optionsOrText.keyPoints ?? [];
    finalUserId = optionsOrText.userId ?? "guest";
  } else {
    text = optionsOrText;
  }

  // Normalize action items into structured objects with immutable UUIDs
  const finalActionItems: ActionItem[] = rawActionItems.map((item) => {
    if (typeof item === "string") {
      return { id: `act_${generateUuid()}`, text: item, completed: false };
    }
    return {
      id: item.id || `act_${generateUuid()}`,
      text: item.text,
      completed: Boolean(item.completed),
    };
  });

  const actionItemsJson = JSON.stringify(finalActionItems);
  const keyPointsJson = JSON.stringify(finalKeyPoints);
  const settings = await getAppSettings();

  // "Never store": keep in-memory session note only, do not write to SQLite
  if (settings.localStoragePolicy === "never") {
    return {
      id: -Date.now(),
      text,
      createdAt,
      durationMs: finalDurationMs,
      expansionsApplied: finalExpansions,
      audioUri: finalAudioUri,
      category: finalCategory,
      mode: finalMode,
      summary: finalSummary,
      actionItems: finalActionItems,
      keyPoints: finalKeyPoints,
      userId: finalUserId,
    };
  }

  const clientId = generateUuid();
  const result = await db.runAsync(
    `INSERT INTO notes (text, created_at, duration_ms, expansions_applied, audio_uri, category, mode, summary, action_items, key_points, user_id, client_id, updated_at, sync_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
    text,
    createdAt,
    finalDurationMs,
    finalExpansions,
    finalAudioUri,
    finalCategory,
    finalMode,
    finalSummary,
    actionItemsJson,
    keyPointsJson,
    finalUserId,
    clientId,
    createdAt
  );

  return {
    id: result.lastInsertRowId,
    text,
    createdAt,
    durationMs: finalDurationMs,
    expansionsApplied: finalExpansions,
    audioUri: finalAudioUri,
    category: finalCategory,
    mode: finalMode,
    summary: finalSummary,
    actionItems: finalActionItems,
    keyPoints: finalKeyPoints,
    userId: finalUserId,
  };
}

/** Deletes matching notes from this device together with their recordings. */
async function deleteLocalNotes(where: string, ...params: (string | number)[]): Promise<number> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ audio_uri: string }>(
    `SELECT audio_uri FROM notes WHERE ${where} AND audio_uri IS NOT NULL`,
    ...params
  );
  for (const row of rows) {
    await deleteAudioFile(row.audio_uri);
  }
  const result = await db.runAsync(`DELETE FROM notes WHERE ${where}`, ...params);
  return result.changes;
}

export async function purgeExpiredNotes(userId: string): Promise<number> {
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  return deleteLocalNotes("user_id = ? AND created_at < ?", userId, cutoff);
}

export async function clearUserNotes(userId: string): Promise<number> {
  return deleteLocalNotes("user_id = ?", userId);
}

export type ListNotesFilter = {
  userId?: string;
  category?: NoteCategory | "All";
  mode?: SessionMode | "All";
  searchQuery?: string;
  hasActionItems?: boolean;
};

export async function listNotes(filter?: ListNotesFilter): Promise<VoiceNote[]> {
  if (!filter?.userId) {
    return [];
  }

  const settings = await getAppSettings();
  if (settings.localStoragePolicy === "never") {
    return [];
  }
  if (settings.localStoragePolicy === "24h") {
    await purgeExpiredNotes(filter.userId);
  }

  const db = await getDb();
  const conditions: string[] = ["user_id = ?", "deleted_at IS NULL"];
  const params: (string | number)[] = [filter.userId];

  if (filter?.category && filter.category !== "All") {
    conditions.push("category = ?");
    params.push(filter.category);
  }

  if (filter?.mode && filter.mode !== "All") {
    conditions.push("mode = ?");
    params.push(filter.mode);
  }

  if (filter?.hasActionItems) {
    conditions.push("action_items IS NOT NULL AND action_items != '[]'");
  }

  if (filter?.searchQuery && filter.searchQuery.trim().length > 0) {
    conditions.push("(text LIKE ? OR summary LIKE ?)");
    params.push(`%${filter.searchQuery.trim()}%`, `%${filter.searchQuery.trim()}%`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const query = `
    SELECT id, text, created_at, duration_ms, expansions_applied, audio_uri, category, mode, summary, action_items, key_points
    FROM notes
    ${whereClause}
    ORDER BY created_at DESC
  `;

  const rows = await db.getAllAsync<NoteRow>(query, ...params);
  return rows.map(mapRowToVoiceNote);
}

export async function toggleActionItem(noteId: number, itemId: string): Promise<VoiceNote | null> {
  const db = await getDb();
  let updatedNote: VoiceNote | null = null;

  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<NoteRow>("SELECT * FROM notes WHERE id = ?", noteId);
    if (!row) return;

    const items = parseActionItems(row.action_items);
    const updatedItems = items.map((item) =>
      item.id === itemId ? { ...item, completed: !item.completed } : item
    );

    await db.runAsync(
      "UPDATE notes SET action_items = ?, updated_at = ?, sync_status = 'pending' WHERE id = ?",
      JSON.stringify(updatedItems),
      Date.now(),
      noteId
    );

    updatedNote = {
      ...mapRowToVoiceNote(row),
      actionItems: updatedItems,
    };
  });

  return updatedNote;
}

export async function updateNoteMode(
  id: number,
  mode: SessionMode,
  summary?: string | null,
  actionItems?: ActionItem[],
  keyPoints?: string[]
): Promise<void> {
  const db = await getDb();
  const updates: string[] = ["mode = ?", "updated_at = ?", "sync_status = 'pending'"];
  const params: (string | null | number)[] = [mode, Date.now()];

  if (summary !== undefined) {
    updates.push("summary = ?");
    params.push(summary);
  }
  if (actionItems !== undefined) {
    updates.push("action_items = ?");
    params.push(JSON.stringify(actionItems));
  }
  if (keyPoints !== undefined) {
    updates.push("key_points = ?");
    params.push(JSON.stringify(keyPoints));
  }

  params.push(id);
  await db.runAsync(`UPDATE notes SET ${updates.join(", ")} WHERE id = ?`, ...params);
}

export async function updateNoteCategory(id: number, category: NoteCategory): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    "UPDATE notes SET category = ?, updated_at = ?, sync_status = 'pending' WHERE id = ?",
    category,
    Date.now(),
    id
  );
}

export async function updateNote(
  id: number,
  updates: {
    text?: string;
    category?: NoteCategory;
    mode?: SessionMode;
    summary?: string | null;
    actionItems?: ActionItem[];
    keyPoints?: string[];
  }
): Promise<void> {
  const db = await getDb();
  const sets: string[] = [];
  const params: (string | null | number)[] = [];

  if (updates.text !== undefined) {
    sets.push("text = ?");
    params.push(updates.text);
  }
  if (updates.category !== undefined) {
    sets.push("category = ?");
    params.push(updates.category);
  }
  if (updates.mode !== undefined) {
    sets.push("mode = ?");
    params.push(updates.mode);
  }
  if (updates.summary !== undefined) {
    sets.push("summary = ?");
    params.push(updates.summary);
  }
  if (updates.actionItems !== undefined) {
    sets.push("action_items = ?");
    params.push(JSON.stringify(updates.actionItems));
  }
  if (updates.keyPoints !== undefined) {
    sets.push("key_points = ?");
    params.push(JSON.stringify(updates.keyPoints));
  }

  if (sets.length === 0) return;

  sets.push("updated_at = ?", "sync_status = 'pending'");
  params.push(Date.now(), id);
  await db.runAsync(`UPDATE notes SET ${sets.join(", ")} WHERE id = ?`, ...params);
}

export async function deleteNote(id: number): Promise<void> {
  const db = await getDb();

  // Clean up associated audio file first to prevent storage leakage
  const existing = await db.getFirstAsync<{ audio_uri: string | null; remote_id: string | null }>(
    "SELECT audio_uri, remote_id FROM notes WHERE id = ?",
    id
  );

  if (existing?.audio_uri) {
    await deleteAudioFile(existing.audio_uri);
  }

  if (existing?.remote_id) {
    const now = Date.now();
    await db.runAsync(
      "UPDATE notes SET deleted_at = ?, updated_at = ?, sync_status = 'deleted' WHERE id = ?",
      now,
      now,
      id
    );
  } else {
    await db.runAsync("DELETE FROM notes WHERE id = ?", id);
  }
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
