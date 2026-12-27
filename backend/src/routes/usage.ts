import { Router, Response } from "express";
import { requireAuth, AuthenticatedRequest } from "../auth/middleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { getUserUsageSummary } from "../limits/rateLimiter.js";

const router = Router();

router.get("/me", requireAuth, asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const summary = await getUserUsageSummary(req.user!.id, req.user!.plan);
  res.json({
    success: true,
    data: summary,
  });
}));

export default router;
