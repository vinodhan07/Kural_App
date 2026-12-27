import { getSupabaseClient } from "../db/supabase.js";

export type SessionMode = "quick_clean" | "action" | "meeting" | "learning";

export interface ActionItemDto {
  id: string;
  text: string;
  completed: boolean;
}

export interface CloudNoteDto {
  id: string;
  userId: string;
  clientId: string | null;
  text: string;
  summary: string | null;
  mode: SessionMode;
  category: string;
  durationMs: number;
  expansionsApplied: number;
  actionItems: ActionItemDto[];
  keyPoints: string[];
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export interface NoteUpsertInput {
  id?: string;
  clientId?: string | null;
  text: string;
  summary?: string | null;
  mode?: SessionMode;
  category?: string;
  durationMs?: number;
  expansionsApplied?: number;
  actionItems?: ActionItemDto[];
  keyPoints?: string[];
  createdAt?: number;
  updatedAt?: number;
}

export interface NotesSyncRequest {
  lastSyncAt?: number;
  upserts?: NoteUpsertInput[];
  deletedIds?: string[];
}

export interface NotesSyncResult {
  notes: CloudNoteDto[];
  deletedIds: string[];
  serverTime: number;
}

type SupabaseNoteRow = {
  id: string;
  user_id: string;
  client_id: string | null;
  text: string;
  summary: string | null;
  mode: string;
  category: string;
  duration_ms: number;
  expansions_applied: number;
  action_items: ActionItemDto[] | null;
  key_points: string[] | null;
  created_at: number;
  updated_at: number;
  server_updated_at: number;
  deleted_at: number | null;
};

function mapRow(row: SupabaseNoteRow): CloudNoteDto {
  const mode: SessionMode =
    row.mode === "action" || row.mode === "meeting" || row.mode === "learning"
      ? row.mode
      : "quick_clean";

  return {
    id: row.id,
    userId: row.user_id,
    clientId: row.client_id ?? null,
    text: row.text,
    summary: row.summary ?? null,
    mode,
    category: row.category || "Personal",
    durationMs: Number(row.duration_ms || 0),
    expansionsApplied: Number(row.expansions_applied || 0),
    actionItems: Array.isArray(row.action_items) ? row.action_items : [],
    keyPoints: Array.isArray(row.key_points) ? row.key_points : [],
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
    deletedAt: row.deleted_at !== null && row.deleted_at !== undefined ? Number(row.deleted_at) : null,
  };
}

export async function listNotesSince(
  userId: string,
  since?: number,
  limit = 200
): Promise<NotesSyncResult> {
  const supabase = getSupabaseClient();
  const serverTime = Date.now();
  const clampedLimit = Math.min(Math.max(limit, 1), 500);

  let query = supabase
    .from("notes")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(clampedLimit);

  if (typeof since === "number" && since > 0) {
    query = query.gte("server_updated_at", since);
  } else {
    query = query.is("deleted_at", null);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Supabase listNotesSince failed: ${error.message}`);
  }

  const rows = (data || []) as SupabaseNoteRow[];
  const notes: CloudNoteDto[] = [];
  const deletedIds: string[] = [];

  for (const row of rows) {
    if (row.deleted_at !== null && row.deleted_at !== undefined) {
      deletedIds.push(row.id);
    } else {
      notes.push(mapRow(row));
    }
  }

  return { notes, deletedIds, serverTime };
}

const SYNC_PAGE_SIZE = 500;
// Re-send a few seconds of changes on every sync, so clock differences between the API
// and the database or a write still committing cannot hide one. Applying twice is harmless.
const SYNC_OVERLAP_MS = 10_000;

/** Every change since the given time, however many there are (all live notes on first sync). */
async function listAllChanges(userId: string, since?: number): Promise<NotesSyncResult> {
  const supabase = getSupabaseClient();
  const serverTime = Date.now() - SYNC_OVERLAP_MS;
  const notes: CloudNoteDto[] = [];
  const deletedIds: string[] = [];
  let last: SupabaseNoteRow | null = null;

  for (;;) {
    let query = supabase
      .from("notes")
      .select("*")
      .eq("user_id", userId)
      .order("server_updated_at", { ascending: true })
      .order("id", { ascending: true })
      .limit(SYNC_PAGE_SIZE);
    query =
      typeof since === "number" && since > 0
        ? query.gte("server_updated_at", since)
        : query.is("deleted_at", null);
    if (last) {
      const at = Number(last.server_updated_at);
      query = query.or(`server_updated_at.gt.${at},and(server_updated_at.eq.${at},id.gt.${last.id})`);
    }

    const { data, error } = await query;
    if (error) throw new Error(`Supabase sync listing failed: ${error.message}`);
    const rows = (data || []) as SupabaseNoteRow[];
    for (const row of rows) {
      if (row.deleted_at !== null && row.deleted_at !== undefined) deletedIds.push(row.id);
      else notes.push(mapRow(row));
    }
    if (rows.length < SYNC_PAGE_SIZE) break;
    last = rows[rows.length - 1];
  }

  return { notes, deletedIds, serverTime };
}

export async function upsertNote(userId: string, input: NoteUpsertInput): Promise<CloudNoteDto> {
  const supabase = getSupabaseClient();
  const now = Date.now();
  const createdAt = input.createdAt ?? now;
  const updatedAt = input.updatedAt ?? now;

  // Check for existing note by id or client_id for last-write-wins + idempotency
  let existing: SupabaseNoteRow | null = null;
  if (input.id) {
    const { data, error } = await supabase
      .from("notes")
      .select("*")
      .eq("id", input.id)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw new Error(`Supabase lookup by id failed: ${error.message}`);
    existing = (data as SupabaseNoteRow | null) ?? null;
  } else if (input.clientId) {
    const { data, error } = await supabase
      .from("notes")
      .select("*")
      .eq("user_id", userId)
      .eq("client_id", input.clientId)
      .maybeSingle();
    if (error) throw new Error(`Supabase lookup by client_id failed: ${error.message}`);
    existing = (data as SupabaseNoteRow | null) ?? null;
  }

  if (existing) {
    // Last-write-wins: if server version is newer, keep server copy
    if (Number(existing.updated_at) > updatedAt) {
      return mapRow(existing);
    }

    const { data, error } = await supabase
      .from("notes")
      .update({
        text: input.text,
        summary: input.summary ?? null,
        mode: input.mode ?? existing.mode,
        category: input.category ?? existing.category,
        duration_ms: input.durationMs ?? existing.duration_ms,
        expansions_applied: input.expansionsApplied ?? existing.expansions_applied,
        action_items: input.actionItems ?? existing.action_items ?? [],
        key_points: input.keyPoints ?? existing.key_points ?? [],
        updated_at: updatedAt,
        deleted_at: null,
      })
      .eq("id", existing.id)
      .eq("user_id", userId)
      .select("*")
      .single();

    if (error) throw new Error(`Supabase update failed: ${error.message}`);
    return mapRow(data as SupabaseNoteRow);
  }

  const insertPayload = {
    ...(input.id ? { id: input.id } : {}),
    user_id: userId,
    client_id: input.clientId ?? null,
    text: input.text,
    summary: input.summary ?? null,
    mode: input.mode ?? "quick_clean",
    category: input.category ?? "Personal",
    duration_ms: input.durationMs ?? 0,
    expansions_applied: input.expansionsApplied ?? 0,
    action_items: input.actionItems ?? [],
    key_points: input.keyPoints ?? [],
    created_at: createdAt,
    updated_at: updatedAt,
    deleted_at: null,
  };

  const { data, error } = await supabase
    .from("notes")
    .insert(insertPayload)
    .select("*")
    .single();

  if (error) throw new Error(`Supabase insert failed: ${error.message}`);
  return mapRow(data as SupabaseNoteRow);
}

export async function updateNote(
  userId: string,
  noteId: string,
  patch: Partial<NoteUpsertInput>
): Promise<CloudNoteDto | null> {
  const supabase = getSupabaseClient();
  const now = patch.updatedAt ?? Date.now();

  const updateFields: Record<string, unknown> = { updated_at: now };
  if (patch.text !== undefined) updateFields.text = patch.text;
  if (patch.summary !== undefined) updateFields.summary = patch.summary;
  if (patch.mode !== undefined) updateFields.mode = patch.mode;
  if (patch.category !== undefined) updateFields.category = patch.category;
  if (patch.actionItems !== undefined) updateFields.action_items = patch.actionItems;
  if (patch.keyPoints !== undefined) updateFields.key_points = patch.keyPoints;

  const { data, error } = await supabase
    .from("notes")
    .update(updateFields)
    .eq("id", noteId)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .select("*")
    .maybeSingle();

  if (error) throw new Error(`Supabase patch failed: ${error.message}`);
  return data ? mapRow(data as SupabaseNoteRow) : null;
}

export async function softDeleteNote(userId: string, noteId: string): Promise<boolean> {
  const supabase = getSupabaseClient();
  const now = Date.now();

  const { data, error } = await supabase
    .from("notes")
    .update({ deleted_at: now, updated_at: now })
    .eq("id", noteId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (error) throw new Error(`Supabase delete failed: ${error.message}`);
  return Boolean(data);
}

export async function syncNotesBatch(
  userId: string,
  req: NotesSyncRequest
): Promise<NotesSyncResult> {
  const upserts = Array.isArray(req.upserts) ? req.upserts : [];
  const deletedIds = Array.isArray(req.deletedIds) ? req.deletedIds : [];

  for (const item of upserts) {
    await upsertNote(userId, item);
  }

  for (const noteId of deletedIds) {
    if (noteId) {
      await softDeleteNote(userId, noteId);
    }
  }

  return listAllChanges(userId, req.lastSyncAt);
}
