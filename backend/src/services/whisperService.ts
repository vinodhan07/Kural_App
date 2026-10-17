import fs from "fs";
import path from "path";
import Groq, { toFile } from "groq-sdk";
import { env } from "../config/env.js";

const groq = new Groq({ apiKey: env.GROQ_API_KEY });

export interface TranscriptionOptions {
  prompt?: string;
  language?: string;
  originalFilename?: string;
}

export async function transcribeAudioFile(
  filePath: string,
  options: TranscriptionOptions = {}
): Promise<string> {
  const fileStream = fs.createReadStream(filePath);

  // Guarantee that Groq receives a filename with a supported extension (.m4a, .mp3, .wav, etc.)
  const candidateName = options.originalFilename || path.basename(filePath) || "recording.m4a";
  const validFilename = /\.(flac|mp3|mp4|mpeg|mpga|m4a|ogg|opus|wav|webm)$/i.test(candidateName)
    ? candidateName
    : `${candidateName}.m4a`;

  const file = await toFile(fileStream, validFilename);

  const transcription = await groq.audio.transcriptions.create({
    file,
    model: "whisper-large-v3-turbo",
    prompt: options.prompt || "Voice dictation notes, clear speech, punctuated.",
    response_format: "json",
    temperature: 0.1,
  });

  return transcription.text.trim();
}
