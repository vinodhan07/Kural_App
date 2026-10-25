import express from "express";
import cors from "cors";
import healthRouter from "./routes/health.js";
import agentRouter from "./routes/agent.js";
import { authRouter } from "./routes/authRoutes.js";
import { globalErrorHandler } from "./middlewares/errorHandler.js";

export const app = express();

// Security Headers (nosniff, frame denial, XSS protection)
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("X-XSS-Protection", "1; mode=block");
  next();
});

// Middlewares
app.use(cors({ origin: "*" })); // Permissive for Expo Go and local dev
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));

// Route registrations
app.use("/api", healthRouter);
app.use("/api/v1/agent", agentRouter);
app.use("/api/v1/auth", authRouter);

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
