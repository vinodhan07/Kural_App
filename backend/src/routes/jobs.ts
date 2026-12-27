import { Router, Response } from "express";
import { requireAuth, AuthenticatedRequest } from "../auth/middleware.js";
import { TransformRequestSchema } from "../schemas/voiceAgent.js";
import { enqueueTransformJob, getJobForUser } from "../workers/jobQueue.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { quotaGuardMiddleware } from "../limits/rateLimiter.js";

const router = Router();

router.post(
  "/transform",
  requireAuth,
  quotaGuardMiddleware,
  asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const parsed = TransformRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message || "Invalid request payload",
        },
      });
      return;
    }

    const idempotencyKey =
      typeof req.headers["idempotency-key"] === "string"
        ? req.headers["idempotency-key"].slice(0, 128)
        : undefined;

    const job = await enqueueTransformJob({
      userId: req.user!.id,
      mode: parsed.data.mode,
      text: parsed.data.text,
      idempotencyKey,
      requestId: req.requestId,
    });

    res.status(202).json({
      success: true,
      data: {
        jobId: job.id,
        status: job.status,
      },
    });
  })
);

router.get("/:id", requireAuth, asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const jobId = String(req.params.id);
  const job = await getJobForUser(jobId, req.user!.id);
  if (!job) {
    res.status(404).json({
      success: false,
      error: {
        code: "JOB_NOT_FOUND",
        message: "Job not found",
      },
    });
    return;
  }

  res.json({
    success: true,
    data: job,
  });
}));

export default router;
