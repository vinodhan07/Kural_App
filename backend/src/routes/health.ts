import { Router, Request, Response } from "express";
import { checkDbReady } from "../db/client.js";
import { runMigrations } from "../db/migrate.js";
import { checkSupabaseReady } from "../db/supabase.js";

const router = Router();

router.get("/health", (_req: Request, res: Response) => {
  res.status(200).json({
    status: "ok",
    service: "my-voice-backend",
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

router.get("/ready", async (_req: Request, res: Response) => {
  try {
    await runMigrations();
    const [dbOk, supabaseOk] = await Promise.all([checkDbReady(), checkSupabaseReady()]);
    if (!dbOk || !supabaseOk) {
      res.status(503).json({
        status: "not_ready",
        checks: { database: dbOk ? "ok" : "down", supabase: supabaseOk ? "ok" : "down" },
        timestamp: new Date().toISOString(),
      });
      return;
    }

    res.status(200).json({
      status: "ready",
      checks: { database: "ok", supabase: "ok" },
      timestamp: new Date().toISOString(),
    });
  } catch {
    res.status(503).json({
      status: "not_ready",
      checks: { database: "error" },
      timestamp: new Date().toISOString(),
    });
  }
});

export default router;
