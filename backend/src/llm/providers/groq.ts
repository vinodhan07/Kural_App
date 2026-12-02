import fs from "fs";
import path from "path";
import Groq, { toFile } from "groq-sdk";
import { env } from "../../config/env.js";
import { ProviderCompletionResult } from "./fake.js";

let groqClient: Groq | null = null;

function getGroqClient(): Groq {
  if (!groqClient) {
    if (!env.GROQ_API_KEY) {
      throw new Error("GROQ_API_KEY is not configured");
    }
    groqClient = new Groq({ apiKey: env.GROQ_API_KEY });
  }
  return groqClient;
}

export async function runGroqCompletion(
  model: string,
  systemPrompt: string,
  userPrompt: string,
  maxTokens: number = 1500
): Promise<ProviderCompletionResult> {
  const groq = getGroqClient();
  const response = await groq.chat.completions.create({
    model,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    response_format: { type: "json_object" },
    temperature: 0.2,
    max_tokens: maxTokens,
  });

  return {
    rawJson: response.choices[0]?.message?.content ?? "{}",
    model,
    inputTokens: response.usage?.prompt_tokens ?? 0,
    outputTokens: response.usage?.completion_tokens ?? 0,
  };
}

export async function runGroqTranscription(
  filePath: string,
  options: { prompt?: string; language?: string; originalFilename?: string } = {}
): Promise<string> {
  const groq = getGroqClient();
  const candidateName = options.originalFilename || path.basename(filePath) || "recording.m4a";
  const validFilename = /\.(flac|mp3|mp4|mpeg|mpga|m4a|ogg|opus|wav|webm)$/i.test(candidateName)
    ? candidateName
    : `${candidateName}.m4a`;

  const models = Array.from(
    new Set([env.GROQ_TRANSCRIPTION_MODEL, "whisper-large-v3", "whisper-large-v3-turbo"])
  );

  const explicitLang =
    options.language && options.language !== "auto" ? options.language.trim().toLowerCase() : undefined;

  let lastError: unknown;
  for (const model of models) {
    try {
      const fileStream = fs.createReadStream(filePath);
      const file = await toFile(fileStream, validFilename);
      const transcription = await groq.audio.transcriptions.create({
        file,
        model,
        ...(explicitLang ? { language: explicitLang } : {}),
        prompt:
          options.prompt ||
          "Multilingual voice dictation in Tamil (தமிழ்), English, and Tanglish, with clear punctuation.",
        response_format: "json",
        temperature: 0.1,
      });
      return transcription.text.trim();
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError;
}
