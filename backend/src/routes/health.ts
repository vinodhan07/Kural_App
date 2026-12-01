import { Router, Request, Response } from "express";
import { checkDbReady } from "../db/client.js";
import { runMigrations } from "../db/migrate.js";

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
    const dbOk = await checkDbReady();
    if (!dbOk) {
      res.status(503).json({
        status: "not_ready",
        checks: { database: "down" },
        timestamp: new Date().toISOString(),
      });
      return;
    }

    res.status(200).json({
      status: "ready",
      checks: { database: "ok" },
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
