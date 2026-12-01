import { Request, Response, NextFunction } from "express";
import { env } from "../config/env.js";

export function maintenanceMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  // Always allow health & readiness probes
  if (req.path.startsWith("/api/health") || req.path.startsWith("/api/ready")) {
    next();
    return;
  }

  if (env.MAINTENANCE_MODE === "down") {
    res.setHeader("Retry-After", "300");
    res.status(503).json({
      success: false,
      error: {
        code: "SERVICE_MAINTENANCE",
        message: "My Voice is undergoing scheduled maintenance. Please try again shortly.",
      },
    });
    return;
  }

  if (env.MAINTENANCE_MODE === "read_only" && !["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    res.setHeader("Retry-After", "300");
    res.status(503).json({
      success: false,
      error: {
        code: "READ_ONLY_MAINTENANCE",
        message: "My Voice is temporarily in read-only mode. Please try again shortly.",
      },
    });
    return;
  }

  next();
}
