import { Router, Request, Response, NextFunction } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { safeDeleteFile } from "../middlewares/audioCleaner.js";
import { transcribeAudioFile } from "../services/whisperService.js";
import { processVoiceAgent } from "../services/agentService.js";
import { SessionModeSchema } from "../schemas/voiceAgent.js";

const router = Router();

// Ensure temporary uploads directory exists
const tempUploadDir = path.resolve("./temp/uploads");
if (!fs.existsSync(tempUploadDir)) {
  fs.mkdirSync(tempUploadDir, { recursive: true });
}

// Multer diskStorage configuration ensuring valid audio extension on disk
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

const upload = multer({
  storage,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB max audio limit
  },
});

/**
 * POST /api/v1/agent/process
 * Multipart request containing:
 * - audio: Audio file (.m4a, .mp3, .wav)
 * - mode: Optional "quick_clean" | "action" | "meeting" | "learning"
 * - prompt: Optional vocabulary prompt
 */
router.post(
  "/process",
  upload.single("audio"),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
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
      // Validate requested session mode
      const parsedMode = SessionModeSchema.safeParse(req.body.mode || "quick_clean");
      const mode = parsedMode.success ? parsedMode.data : "quick_clean";
      const vocabularyPrompt = req.body.prompt as string | undefined;

      // 1. Transcribe audio with Whisper
      const rawText = await transcribeAudioFile(file.path, {
        prompt: vocabularyPrompt,
        originalFilename: file.originalname || file.filename,
      });

      // 2. Process through AI Voice Agent pipeline with selected Mode
      const result = await processVoiceAgent(rawText, mode);

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    } finally {
      // MANDATORY: Immediately delete temporary audio file from disk
      await safeDeleteFile(file.path);
    }
  }
);

/**
 * POST /api/v1/agent/transform
 * JSON body: { text: string, mode?: SessionMode }
 * Transforms existing note text into target session mode without re-recording audio
 */
router.post(
  "/transform",
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { text, mode: rawMode } = req.body;
      if (!text || typeof text !== "string") {
        res.status(400).json({
          success: false,
          error: {
            code: "MISSING_TEXT",
            message: "Text field is required for transformation",
          },
        });
        return;
      }

      const parsedMode = SessionModeSchema.safeParse(rawMode || "quick_clean");
      const mode = parsedMode.success ? parsedMode.data : "quick_clean";

      const result = await processVoiceAgent(text, mode);

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
