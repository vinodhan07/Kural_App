import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { requireAuth, AuthenticatedRequest } from "../auth/middleware.js";
import { isSupabaseConfigured } from "../db/supabase.js";
import {
  listNotesSince,
  upsertNote,
  syncNotesBatch,
  updateNote,
  softDeleteNote,
} from "../services/notesService.js";
import { logJson } from "../observability/logger.js";
import { RequestWithId } from "../observability/requestId.js";

const notesRouter = Router();

const ActionItemSchema = z.object({
  id: z.string().min(1).max(128),
  text: z.string().max(1000),
  completed: z.boolean(),
});

const NoteUpsertSchema = z.object({
  id: z.string().uuid().optional(),
  clientId: z.string().max(128).nullable().optional(),
  text: z.string().min(1).max(50000),
  summary: z.string().max(10000).nullable().optional(),
  mode: z.enum(["quick_clean", "action", "meeting", "learning"]).optional(),
  category: z.string().max(64).optional(),
  durationMs: z.number().int().min(0).optional(),
  expansionsApplied: z.number().int().min(0).optional(),
  actionItems: z.array(ActionItemSchema).max(200).optional(),
  keyPoints: z.array(z.string().max(1000)).max(200).optional(),
  createdAt: z.number().int().min(0).optional(),
  updatedAt: z.number().int().min(0).optional(),
});

const SyncBatchSchema = z.object({
  lastSyncAt: z.number().int().min(0).optional(),
  upserts: z.array(NoteUpsertSchema).max(100).optional(),
  deletedIds: z.array(z.string().uuid()).max(100).optional(),
});

const NotePatchSchema = NoteUpsertSchema.partial();

function requireSupabase(_req: Request, res: Response, next: NextFunction): void {
  if (!isSupabaseConfigured()) {
    res.status(503).json({
      success: false,
      error: {
        code: "CLOUD_SYNC_UNCONFIGURED",
        message: "Cloud notes sync is not configured on this server.",
      },
    });
    return;
  }
  next();
}

notesRouter.use(requireAuth, requireSupabase);

/**
 * GET /api/v1/notes?since=<epochMs>&limit=<n>
 */
notesRouter.get("/", async (req: Request, res: Response): Promise<void> => {
  try {
    const authUser = (req as AuthenticatedRequest).user!;
    const since = req.query.since ? Number(req.query.since) : undefined;
    const limit = req.query.limit ? Number(req.query.limit) : 200;

    const result = await listNotesSince(
      authUser.id,
      Number.isFinite(since) ? since : undefined,
      Number.isFinite(limit) ? limit : 200
    );

    res.json({ success: true, data: result });
  } catch (error) {
    logJson("error", "notes_list_failed", {
      requestId: (req as RequestWithId).requestId,
      message: error instanceof Error ? error.message : String(error),
    });
    res.status(500).json({
      success: false,
      error: { code: "NOTES_FETCH_FAILED", message: "Failed to fetch cloud notes" },
    });
  }
});

/**
 * POST /api/v1/notes
 */
notesRouter.post("/", async (req: Request, res: Response): Promise<void> => {
  try {
    const authUser = (req as AuthenticatedRequest).user!;
    const parsed = NoteUpsertSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: { code: "INVALID_NOTE", message: "Invalid note payload" },
      });
      return;
    }

    const note = await upsertNote(authUser.id, parsed.data);
    res.status(201).json({ success: true, data: { note } });
  } catch (error) {
    logJson("error", "notes_upsert_failed", {
      requestId: (req as RequestWithId).requestId,
      message: error instanceof Error ? error.message : String(error),
    });
    res.status(500).json({
      success: false,
      error: { code: "NOTES_SAVE_FAILED", message: "Failed to save note to cloud" },
    });
  }
});

/**
 * POST /api/v1/notes/sync
 */
notesRouter.post("/sync", async (req: Request, res: Response): Promise<void> => {
  try {
    const authUser = (req as AuthenticatedRequest).user!;
    const parsed = SyncBatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: { code: "INVALID_SYNC_PAYLOAD", message: "Invalid sync payload" },
      });
      return;
    }

    const result = await syncNotesBatch(authUser.id, parsed.data);
    res.json({ success: true, data: result });
  } catch (error) {
    logJson("error", "notes_sync_failed", {
      requestId: (req as RequestWithId).requestId,
      message: error instanceof Error ? error.message : String(error),
    });
    res.status(500).json({
      success: false,
      error: { code: "NOTES_SYNC_FAILED", message: "Failed to synchronize cloud notes" },
    });
  }
});

/**
 * PATCH /api/v1/notes/:id
 */
notesRouter.patch("/:id", async (req: Request, res: Response): Promise<void> => {
  try {
    const authUser = (req as AuthenticatedRequest).user!;
    const noteId = String(req.params.id || "");
    if (!z.string().uuid().safeParse(noteId).success) {
      res.status(400).json({
        success: false,
        error: { code: "INVALID_NOTE_ID", message: "Invalid note ID" },
      });
      return;
    }

    const parsed = NotePatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: { code: "INVALID_NOTE_PATCH", message: "Invalid update payload" },
      });
      return;
    }

    const note = await updateNote(authUser.id, noteId, parsed.data);
    if (!note) {
      res.status(404).json({
        success: false,
        error: { code: "NOTE_NOT_FOUND", message: "Note not found" },
      });
      return;
    }

    res.json({ success: true, data: { note } });
  } catch (error) {
    logJson("error", "notes_patch_failed", {
      requestId: (req as RequestWithId).requestId,
      message: error instanceof Error ? error.message : String(error),
    });
    res.status(500).json({
      success: false,
      error: { code: "NOTES_UPDATE_FAILED", message: "Failed to update cloud note" },
    });
  }
});

/**
 * DELETE /api/v1/notes/:id
 */
notesRouter.delete("/:id", async (req: Request, res: Response): Promise<void> => {
  try {
    const authUser = (req as AuthenticatedRequest).user!;
    const noteId = String(req.params.id || "");
    if (!z.string().uuid().safeParse(noteId).success) {
      res.status(400).json({
        success: false,
        error: { code: "INVALID_NOTE_ID", message: "Invalid note ID" },
      });
      return;
    }

    const deleted = await softDeleteNote(authUser.id, noteId);
    if (!deleted) {
      res.status(404).json({
        success: false,
        error: { code: "NOTE_NOT_FOUND", message: "Note not found" },
      });
      return;
    }

    res.json({ success: true, data: { deleted: true, id: noteId } });
  } catch (error) {
    logJson("error", "notes_delete_failed", {
      requestId: (req as RequestWithId).requestId,
      message: error instanceof Error ? error.message : String(error),
    });
    res.status(500).json({
      success: false,
      error: { code: "NOTES_DELETE_FAILED", message: "Failed to delete cloud note" },
    });
  }
});

export default notesRouter;
