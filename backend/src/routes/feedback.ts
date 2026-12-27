import crypto from "crypto";
import { Router, Response } from "express";
import { z } from "zod";
import { optionalAuth, AuthenticatedRequest } from "../auth/middleware.js";
import { getDb } from "../db/client.js";
import { runMigrations } from "../db/migrate.js";
import { getSupabaseClient, shouldUseSupabaseCore } from "../db/supabase.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { logJson } from "../observability/logger.js";

const router = Router();

const FeedbackSchema = z.object({
  tabType: z.enum(["issue", "feedback"]),
  requestType: z.string().trim().min(1).max(100),
  message: z.string().trim().min(1, "Message is required").max(4000),
  attachmentName: z.string().trim().max(255).optional().nullable(),
});

router.post("/", optionalAuth, asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const parsed = FeedbackSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: parsed.error.issues[0]?.message || "Invalid feedback submission",
      },
    });
    return;
  }

  const id = `fb_${crypto.randomUUID()}`;
  const userId = req.user?.id || `anon:${req.ip || "local"}`;
  const now = Date.now();

  if (shouldUseSupabaseCore()) {
    const { error } = await getSupabaseClient()
      .from("feedback_submissions")
      .insert({
        id,
        user_id: userId,
        tab_type: parsed.data.tabType,
        request_type: parsed.data.requestType,
        message: parsed.data.message,
        attachment_name: parsed.data.attachmentName ?? null,
        created_at: now,
      });
    if (error) {
      throw new Error(`Supabase feedback insert failed: ${error.message}`);
    }
  } else {
    await runMigrations();
    const db = getDb();
    await db.execute({
      sql: `INSERT INTO feedback_submissions (id, user_id, tab_type, request_type, message, attachment_name, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [
        id,
        userId,
        parsed.data.tabType,
        parsed.data.requestType,
        parsed.data.message,
        parsed.data.attachmentName ?? null,
        now,
      ],
    });
  }

  logJson("info", "feedback_submitted", {
    requestId: req.requestId,
    userId,
    tabType: parsed.data.tabType,
    requestType: parsed.data.requestType,
    hasAttachment: Boolean(parsed.data.attachmentName),
  });

  res.status(201).json({
    success: true,
    data: { id, createdAt: now },
  });
}));

export default router;
