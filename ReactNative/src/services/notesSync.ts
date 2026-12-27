import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { getAuthSession } from "./authStorage";
import { authFetch } from "./session";
import { getDb } from "./db";
import { getAppSettings } from "./settingsStorage";
import type { ActionItem } from "./noteStorage";

interface SyncNoteRow {
  id: number;
  remote_id: string | null;
  client_id: string | null;
  text: string;
  summary: string | null;
  mode: string | null;
  category: string | null;
  duration_ms: number;
  expansions_applied: number;
  action_items: string | null;
  key_points: string | null;
  created_at: number;
  updated_at: number;
  sync_status: string;
  deleted_at: number | null;
}

interface RemoteNoteDto {
  id: string;
  clientId: string | null;
  text: string;
  summary: string | null;
  mode: string;
  category: string;
  durationMs: number;
  expansionsApplied: number;
  actionItems: ActionItem[];
  keyPoints: string[];
  createdAt: number;
  updatedAt: number;
}

export interface SyncOutcome {
  synced: boolean;
  pushed: number;
  pulled: number;
}

interface SyncResponse {
  notes: RemoteNoteDto[];
  deletedIds: string[];
  serverTime: number;
}

// The server accepts at most 100 changes and 2 MB per request
const MAX_BATCH_ITEMS = 50;
const MAX_BATCH_CHARS = 400_000;
// Upload-only requests ask for changes since the far future, so nothing is downloaded twice
const NO_DOWNLOAD = 8_640_000_000_000_000;

let activeSyncPromise: Promise<SyncOutcome> | null = null;

function lastSyncKey(userId: string): string {
  // SecureStore keys allow [a-zA-Z0-9._-]
  const safeId = userId.replace(/[^a-zA-Z0-9._-]/g, "_");
  return `kural_notes_sync_${safeId}`;
}

async function getLastSyncAt(userId: string): Promise<number> {
  const key = lastSyncKey(userId);
  try {
    const raw =
      Platform.OS === "web"
        ? typeof window !== "undefined" && window.localStorage
          ? window.localStorage.getItem(key)
          : null
        : await SecureStore.getItemAsync(key);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

async function setLastSyncAt(userId: string, timestamp: number): Promise<void> {
  const key = lastSyncKey(userId);
  try {
    if (Platform.OS === "web") {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(key, String(timestamp));
      }
    } else {
      await SecureStore.setItemAsync(key, String(timestamp));
    }
  } catch {
    // Non-fatal
  }
}

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function postSync(body: Record<string, unknown>): Promise<Response> {
  return authFetch("/api/v1/notes/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function runSync(userId: string): Promise<SyncOutcome> {
  const session = await getAuthSession();
  if (!session.token || !session.user || session.user.id !== userId) {
    return { synced: false, pushed: 0, pulled: 0 };
  }

  const settings = await getAppSettings();
  if (!settings.cloudSyncEnabled || settings.localStoragePolicy === "never") {
    return { synced: false, pushed: 0, pulled: 0 };
  }

  const db = await getDb();
  const pendingRows = await db.getAllAsync<SyncNoteRow>(
    `SELECT * FROM notes WHERE user_id = ? AND sync_status IN ('pending', 'deleted')`,
    userId
  );

  const upserts = pendingRows
    .filter((r) => r.sync_status === "pending" && !r.deleted_at)
    .map((r) => ({
      rowId: r.id,
      note: {
        ...(r.remote_id ? { id: r.remote_id } : {}),
        clientId: r.client_id || `local_${userId}_${r.id}`,
        text: r.text,
        summary: r.summary,
        mode: r.mode || "quick_clean",
        category: r.category || "Personal",
        durationMs: Math.round(r.duration_ms || 0),
        expansionsApplied: r.expansions_applied || 0,
        actionItems: safeParseJson<ActionItem[]>(r.action_items, []),
        keyPoints: safeParseJson<string[]>(r.key_points, []),
        createdAt: r.created_at,
        updatedAt: r.updated_at || r.created_at,
      },
    }));
  const deletedRows = pendingRows.filter((r) => r.sync_status === "deleted");

  const lastSyncAt = await getLastSyncAt(userId);
  const uploadedIds = new Set<number>();

  // Push local changes first, in batches
  let batch: typeof upserts = [];
  let batchChars = 0;
  const flush = async (): Promise<boolean> => {
    if (batch.length === 0) return true;
    const sent = batch;
    batch = [];
    batchChars = 0;
    const res = await postSync({ lastSyncAt: NO_DOWNLOAD, upserts: sent.map((u) => u.note) });
    if (res.status === 400 && sent.length > 1) {
      // One invalid note must not block the others: send them one by one
      for (const item of sent) {
        const single = await postSync({ lastSyncAt: NO_DOWNLOAD, upserts: [item.note] });
        if (single.ok) uploadedIds.add(item.rowId);
        else if (single.status !== 400) return false;
      }
      return true;
    }
    if (res.status === 400) return true; // Rejected note stays on the device as pending
    if (!res.ok) return false;
    sent.forEach((u) => uploadedIds.add(u.rowId));
    return true;
  };

  let uploadOk = true;
  for (const item of upserts) {
    const size = JSON.stringify(item.note).length;
    if (batch.length >= MAX_BATCH_ITEMS || (batch.length > 0 && batchChars + size > MAX_BATCH_CHARS)) {
      uploadOk = await flush();
      if (!uploadOk) break;
    }
    batch.push(item);
    batchChars += size;
  }
  uploadOk = uploadOk && (await flush());

  const deletedIds = deletedRows.flatMap((r) => (r.remote_id ? [r.remote_id] : []));
  for (let i = 0; uploadOk && i < deletedIds.length; i += MAX_BATCH_ITEMS) {
    const res = await postSync({
      lastSyncAt: NO_DOWNLOAD,
      deletedIds: deletedIds.slice(i, i + MAX_BATCH_ITEMS),
    });
    uploadOk = res.ok;
  }

  // Then download everything that changed, including what was just pushed
  const res = uploadOk ? await postSync({ lastSyncAt }) : null;
  const json = res?.ok
    ? ((await res.json()) as { success: boolean; data?: SyncResponse })
    : null;

  if (!json?.success || !json.data) {
    return { synced: false, pushed: 0, pulled: 0 };
  }

  const { notes: remoteNotes, deletedIds: remoteDeletedIds, serverTime } = json.data;

  await db.withTransactionAsync(async () => {
    // Purge locally deleted tombstones that have been pushed
    for (const row of deletedRows) {
      await db.runAsync("DELETE FROM notes WHERE id = ?", row.id);
    }
    for (const row of pendingRows) {
      if (!uploadedIds.has(row.id)) continue;
      // Matching updated_at keeps a note pending if it was edited during the upload
      await db.runAsync(
        `UPDATE notes SET sync_status = 'synced', synced_at = ?
         WHERE id = ? AND updated_at = ? AND sync_status = 'pending'`,
        serverTime,
        row.id,
        row.updated_at
      );
    }

    // Apply remote deletions
    for (const remoteId of remoteDeletedIds) {
      await db.runAsync(
        "DELETE FROM notes WHERE user_id = ? AND remote_id = ?",
        userId,
        remoteId
      );
    }

    // Upsert remote notes into local SQLite
    for (const remote of remoteNotes) {
      const existing = await db.getFirstAsync<{ id: number; updated_at: number }>(
        `SELECT id, updated_at FROM notes
         WHERE user_id = ? AND (remote_id = ? OR (client_id IS NOT NULL AND client_id = ?))`,
        userId,
        remote.id,
        remote.clientId ?? ""
      );

      const actionItemsJson = JSON.stringify(remote.actionItems ?? []);
      const keyPointsJson = JSON.stringify(remote.keyPoints ?? []);

      if (existing) {
        if ((existing.updated_at || 0) <= remote.updatedAt) {
          await db.runAsync(
            `UPDATE notes
             SET remote_id = ?, text = ?, summary = ?, mode = ?, category = ?,
                 duration_ms = ?, expansions_applied = ?, action_items = ?, key_points = ?,
                 updated_at = ?, synced_at = ?, sync_status = 'synced', deleted_at = NULL
             WHERE id = ?`,
            remote.id,
            remote.text,
            remote.summary,
            remote.mode,
            remote.category,
            remote.durationMs,
            remote.expansionsApplied,
            actionItemsJson,
            keyPointsJson,
            remote.updatedAt,
            serverTime,
            existing.id
          );
        }
      } else {
        await db.runAsync(
          `INSERT INTO notes (
             text, created_at, duration_ms, expansions_applied, audio_uri,
             category, mode, summary, action_items, key_points, user_id,
             remote_id, client_id, updated_at, synced_at, sync_status, deleted_at
           ) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced', NULL)`,
          remote.text,
          remote.createdAt,
          remote.durationMs,
          remote.expansionsApplied,
          remote.category,
          remote.mode,
          remote.summary,
          actionItemsJson,
          keyPointsJson,
          userId,
          remote.id,
          remote.clientId,
          remote.updatedAt,
          serverTime
        );
      }
    }
  });

  await setLastSyncAt(userId, serverTime);
  return {
    synced: true,
    pushed: uploadedIds.size + deletedRows.length,
    pulled: remoteNotes.length + remoteDeletedIds.length,
  };
}

/**
 * Runs an offline-safe, coalesced background sync for the given user.
 */
export async function syncNotes(userId: string): Promise<SyncOutcome> {
  if (!userId) return { synced: false, pushed: 0, pulled: 0 };
  if (!activeSyncPromise) {
    activeSyncPromise = runSync(userId)
      .catch((err) => {
        console.warn("[notesSync] Background sync failed (offline?):", err);
        return { synced: false, pushed: 0, pulled: 0 };
      })
      .finally(() => {
        activeSyncPromise = null;
      });
  }
  return activeSyncPromise;
}
