import { Router, Response, NextFunction } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { env } from "../config/env.js";
import { safeDeleteFile } from "../middlewares/audioCleaner.js";
import {
  SessionModeSchema,
  TransformRequestSchema,
  VocabularyPromptSchema,
} from "../schemas/voiceAgent.js";
import { optionalAuth, requireAuth, AuthenticatedRequest } from "../auth/middleware.js";
import { callerKey, guestKey, rateLimit, rateLimitByIp, quotaGuardMiddleware } from "../limits/rateLimiter.js";
import {
  buildCacheKey,
  getCachedVoiceOutput,
  setCachedVoiceOutput,
} from "../cache/responseCache.js";
import { DEGRADED_MODEL, gatewayRunVoiceAgent, gatewayTranscribeAudio } from "../llm/gateway.js";
import { VOICE_AGENT_PROMPT_VERSION } from "../llm/prompts/voiceAgent.v1.js";
import { traceLlmCall } from "../observability/tracer.js";

const router = Router();
// Signed-in users and guests are limited individually: mobile carriers share one IP
// between many people. The wider per-IP guest cap still stops install-ID farming.
const aiRateLimiter = rateLimit("ai", env.RATE_LIMIT_PER_MIN, 60, callerKey);
const guestTrialLimiter = rateLimit("guest_trial", env.GUEST_DAILY_LIMIT, 86400, guestKey);
const guestIpLimiter = rateLimitByIp("guest_trial_ip", env.GUEST_IP_DAILY_LIMIT, 86400);

function allowAuthOrGuestTrial(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (req.user?.id) {
    next();
    return;
  }
  if (req.headers["x-guest-trial"] === "1") {
    void guestIpLimiter(req, res, (err) => {
      if (err) return next(err);
      void guestTrialLimiter(req, res, next);
    });
    return;
  }
  res.status(401).json({
    success: false,
    error: { code: "UNAUTHORIZED", message: "Authentication required" },
  });
}

// Ensure temporary uploads directory exists
const tempUploadDir = path.resolve("./temp/uploads");
if (!fs.existsSync(tempUploadDir)) {
  fs.mkdirSync(tempUploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, tempUploadDir);
  },
  filename: (_req, file, cb) => {
    let ext = path.extname(file.originalname);
    if (!ext || ext.length <= 1) {
      if (
        file.mimetype === "audio/mp4" ||
        file.mimetype === "audio/m4a" ||
        file.mimetype === "audio/x-m4a"
      ) {
        ext = ".m4a";
      } else if (file.mimetype === "audio/mpeg" || file.mimetype === "audio/mp3") {
        ext = ".mp3";
      } else if (file.mimetype === "audio/wav" || file.mimetype === "audio/x-wav") {
        ext = ".wav";
      } else {
        ext = ".m4a";
      }
    }
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `audio-${uniqueSuffix}${ext}`);
  },
});

const ALLOWED_AUDIO_EXTENSIONS = new Set([".m4a", ".mp3", ".mp4", ".wav", ".webm", ".ogg", ".aac", ".3gp"]);
const ALLOWED_AUDIO_MIMES = new Set([
  "audio/m4a",
  "audio/x-m4a",
  "audio/mp4",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/webm",
  "audio/ogg",
  "audio/aac",
  "audio/3gpp",
  "video/webm",
]);

const upload = multer({
  storage,
  limits: {
    fileSize: 25 * 1024 * 1024, // 25MB max audio limit (matches Groq Whisper limit)
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const mime = (file.mimetype || "").toLowerCase();
    if (ALLOWED_AUDIO_MIMES.has(mime) || (ext && ALLOWED_AUDIO_EXTENSIONS.has(ext))) {
      cb(null, true);
      return;
    }
    cb(Object.assign(new Error("Unsupported file type. Only audio recordings (.m4a, .mp3, .wav, .webm, .ogg, .aac) are allowed."), {
      statusCode: 415,
      code: "UNSUPPORTED_AUDIO_TYPE",
      expose: true,
    }));
  },
});

/**
 * POST /api/v1/agent/process
 * Multipart request containing:
 * - audio: Audio file (.m4a, .mp3, .wav)
 * - mode: Optional "quick_clean" | "action" | "meeting" | "learning"
 * - prompt: Optional vocabulary prompt (max 500 chars)
 */
router.post(
  "/process",
  optionalAuth,
  aiRateLimiter,
  allowAuthOrGuestTrial,
  quotaGuardMiddleware,
  upload.single("audio"),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    const file = req.file;

    if (!file) {
      res.status(400).json({
        success: false,
        error: {
          code: "MISSING_AUDIO_FILE",
          message: "No audio file provided in request (field: 'audio')",
        },
      });
      return;
    }

    try {
      const parsedMode = SessionModeSchema.safeParse(req.body.mode || "quick_clean");
      const mode = parsedMode.success ? parsedMode.data : "quick_clean";

      const parsedPrompt = VocabularyPromptSchema.safeParse(req.body.prompt);
      if (!parsedPrompt.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: parsedPrompt.error.issues[0]?.message || "Invalid vocabulary prompt",
          },
        });
        return;
      }

      const userId = callerKey(req);
      const language =
        typeof req.body.language === "string" && req.body.language.length <= 10
          ? req.body.language.trim()
          : undefined;
      const rawText = await gatewayTranscribeAudio(file.path, {
        prompt: parsedPrompt.data,
        language,
        originalFilename: file.originalname || file.filename,
      });

      const cacheKey = buildCacheKey({
        userId,
        mode,
        promptVersion: VOICE_AGENT_PROMPT_VERSION,
        rawText,
      });

      const cachedOutput = await getCachedVoiceOutput(cacheKey);
      if (cachedOutput) {
        await traceLlmCall({
          userId,
          requestId: req.requestId,
          feature: "voice_agent",
          model: "cache",
          promptVersion: VOICE_AGENT_PROMPT_VERSION,
          inputTokens: 0,
          outputTokens: 0,
          costUsd: 0,
          latencyMs: 1,
          cached: true,
          fallbackUsed: false,
          injectionFlagged: false,
        });
        res.status(200).json({
          success: true,
          cached: true,
          data: cachedOutput,
        });
        return;
      }

      const result = await gatewayRunVoiceAgent({
        rawText,
        mode,
        userId,
        language,
        requestId: req.requestId,
      });

      // A degraded result is only the raw transcript; caching it would block a real retry
      if (result.model !== DEGRADED_MODEL) {
        await setCachedVoiceOutput({
          cacheKey,
          userId,
          model: result.model,
          promptVersion: result.promptVersion,
          output: result.output,
        });
      }

      res.status(200).json({
        success: true,
        cached: false,
        data: result.output,
      });
    } catch (err) {
      next(err);
    } finally {
      await safeDeleteFile(file.path);
    }
  }
);

/**
 * POST /api/v1/agent/transform
 * JSON body: { text: string, mode?: SessionMode }
 */
router.post(
  "/transform",
  requireAuth,
  aiRateLimiter,
  quotaGuardMiddleware,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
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

      const { text, mode, language } = parsed.data;
      const userId = callerKey(req);
      const cacheKey = buildCacheKey({
        userId,
        mode,
        promptVersion: VOICE_AGENT_PROMPT_VERSION,
        rawText: text,
      });

      const cachedOutput = await getCachedVoiceOutput(cacheKey);
      if (cachedOutput) {
        await traceLlmCall({
          userId,
          requestId: req.requestId,
          feature: "voice_agent",
          model: "cache",
          promptVersion: VOICE_AGENT_PROMPT_VERSION,
          inputTokens: 0,
          outputTokens: 0,
          costUsd: 0,
          latencyMs: 1,
          cached: true,
          fallbackUsed: false,
          injectionFlagged: false,
        });
        res.status(200).json({
          success: true,
          cached: true,
          data: cachedOutput,
        });
        return;
      }

      const result = await gatewayRunVoiceAgent({
        rawText: text,
        mode,
        userId,
        language,
        requestId: req.requestId,
      });

      // A degraded result is only the raw transcript; caching it would block a real retry
      if (result.model !== DEGRADED_MODEL) {
        await setCachedVoiceOutput({
          cacheKey,
          userId,
          model: result.model,
          promptVersion: result.promptVersion,
          output: result.output,
        });
      }

      res.status(200).json({
        success: true,
        cached: false,
        data: result.output,
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
