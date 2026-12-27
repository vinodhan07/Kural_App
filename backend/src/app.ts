import express from "express";
import cors from "cors";
import { env } from "./config/env.js";
import healthRouter from "./routes/health.js";
import agentRouter from "./routes/agent.js";
import { authRouter } from "./routes/authRoutes.js";
import usageRouter from "./routes/usage.js";
import jobsRouter from "./routes/jobs.js";
import feedbackRouter from "./routes/feedback.js";
import notesRouter from "./routes/notes.js";
import legalRouter from "./routes/legal.js";
import { globalErrorHandler } from "./middlewares/errorHandler.js";
import { requestIdMiddleware } from "./observability/requestId.js";
import { maintenanceMiddleware } from "./recovery/maintenance.js";

export const app = express();

// Trust reverse proxy (Render / AWS ALB) for accurate IP rate limiting & HTTPS checks
app.set("trust proxy", 1);

// Enforce HTTPS in production behind proxy
app.use((req, res, next) => {
  if (
    env.NODE_ENV === "production" &&
    req.headers["x-forwarded-proto"] &&
    req.headers["x-forwarded-proto"] !== "https"
  ) {
    res.status(403).json({
      success: false,
      error: { code: "HTTPS_REQUIRED", message: "HTTPS is required in production" },
    });
    return;
  }
  next();
});

// Request ID + structured JSON request logging (L12)
app.use(requestIdMiddleware);

// Maintenance mode gate (L13)
app.use(maintenanceMiddleware);

// Security Headers (L08)
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("X-XSS-Protection", "1; mode=block");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'");
  if (env.NODE_ENV === "production") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  next();
});

// CORS: strict allowlist in production, permissive for local Expo Go dev
const allowedOrigins = env.CORS_ORIGIN.split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || env.NODE_ENV !== "production" || allowedOrigins.includes("*")) {
        callback(null, true);
        return;
      }
      if (allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(
          Object.assign(new Error("Not allowed by CORS"), {
            statusCode: 403,
            code: "CORS_FORBIDDEN",
            expose: true,
          })
        );
      }
    },
    credentials: true,
  })
);

app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));

// Route registrations
app.use("/", legalRouter);
app.use("/api", healthRouter);
app.use("/api/v1/agent", agentRouter);
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/usage", usageRouter);
app.use("/api/v1/jobs", jobsRouter);
app.use("/api/v1/feedback", feedbackRouter);
app.use("/api/v1/notes", notesRouter);

// 404 Not Found fallback
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: "ROUTE_NOT_FOUND",
      message: "The requested endpoint does not exist",
    },
  });
});

// Global Error Handler
app.use(globalErrorHandler);
