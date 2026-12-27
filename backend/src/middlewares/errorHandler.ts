import { Response, NextFunction } from "express";
import { MulterError } from "multer";
import { ZodError } from "zod";
import { RequestWithId } from "../observability/requestId.js";
import { logJson } from "../observability/logger.js";

export interface AppError extends Error {
  statusCode?: number;
  status?: number;
  code?: string;
  expose?: boolean;
  error?: unknown;
}

export function globalErrorHandler(
  err: AppError,
  req: RequestWithId,
  res: Response,
  _next: NextFunction
): void {
  const upstreamStatus = err.status;
  const explicitStatus = err.statusCode;

  // Log the entire detailed error on the server for debugging
  logJson("error", "server_error", {
    requestId: req.requestId,
    method: req.method,
    path: req.originalUrl,
    errorName: err.name,
    errorCode: err.code,
    explicitStatus,
    upstreamStatus,
    message: err.message,
    upstreamBody: err.error,
    stack: err.stack,
  });

  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid request payload format",
        requestId: req.requestId,
      },
    });
    return;
  }

  if (err instanceof MulterError) {
    const tooLarge = err.code === "LIMIT_FILE_SIZE";
    res.status(tooLarge ? 413 : 400).json({
      success: false,
      error: {
        code: tooLarge ? "AUDIO_TOO_LARGE" : "INVALID_UPLOAD",
        message: tooLarge
          ? "This recording is too long. Please keep recordings under 25 MB."
          : "The audio upload was not valid.",
        requestId: req.requestId,
      },
    });
    return;
  }

  // Only expose 4xx messages when explicitly marked safe via err.expose === true
  if (
    explicitStatus &&
    explicitStatus >= 400 &&
    explicitStatus < 500 &&
    err.expose === true
  ) {
    res.status(explicitStatus).json({
      success: false,
      error: {
        code: err.code || "REQUEST_ERROR",
        message: err.message,
        requestId: req.requestId,
      },
    });
    return;
  }

  // Never leak provider errors (e.g. Groq 401 Invalid API Key), SQL errors, or stack traces
  res.status(500).json({
    success: false,
    error: {
      code: "SERVER_ERROR",
      message: "Server error. Please try again later.",
      requestId: req.requestId,
    },
  });
}
