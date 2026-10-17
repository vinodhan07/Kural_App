import { uploadAsync, FileSystemUploadType } from "expo-file-system/legacy";
import { NoteCategory } from "@/constants/categories";

export type SessionMode = "quick_clean" | "action" | "meeting" | "learning";

export interface VoiceAgentResult {
  cleanedText: string;
  summary: string;
  mode: SessionMode;
  category: NoteCategory;
  actionItems: string[];
  keyPoints: string[];
  wordsSpoken: number;
  rawText: string;
}

export class TranscriptionError extends Error {
  constructor(message: string, public readonly code?: string) {
    super(message);
    this.name = "TranscriptionError";
  }
}

const DEFAULT_BACKEND_URL = "http://192.168.1.30:5000";

export async function processVoiceWithAgent(
  fileUri: string,
  mode: SessionMode = "quick_clean",
  vocabularyPrompt?: string
): Promise<VoiceAgentResult> {
  const rawEnv = process.env.EXPO_PUBLIC_BACKEND_URL;
  // If env was cached from earlier with the virtual switch IP, prioritize the real Wi-Fi IP
  const backendBaseUrl =
    rawEnv && !rawEnv.includes("172.19.80.1") ? rawEnv : DEFAULT_BACKEND_URL;
  const endpoint = `${backendBaseUrl}/api/v1/agent/process`;

  let uploadResult;
  try {
    uploadResult = await uploadAsync(endpoint, fileUri, {
      uploadType: FileSystemUploadType.MULTIPART,
      fieldName: "audio",
      mimeType: "audio/m4a",
      parameters: {
        mode,
        ...(vocabularyPrompt ? { prompt: vocabularyPrompt } : {}),
      },
    });
  } catch (networkError: unknown) {
    const reason =
      networkError instanceof Error ? networkError.message : String(networkError);
    throw new TranscriptionError(
      `Cannot connect to voice backend (${backendBaseUrl}): ${reason}`,
      "NETWORK_FAILED"
    );
  }

  if (uploadResult.status < 200 || uploadResult.status >= 300) {
    let errorMessage = `Server returned ${uploadResult.status}`;
    try {
      const parsedBody = JSON.parse(uploadResult.body);
      if (parsedBody?.error?.message) {
        errorMessage = parsedBody.error.message;
      }
    } catch {
      // ignore
    }
    throw new TranscriptionError(errorMessage, "SERVER_ERROR");
  }

  let json;
  try {
    json = JSON.parse(uploadResult.body);
  } catch {
    throw new TranscriptionError(
      "Received invalid JSON from voice backend",
      "MALFORMED_RESPONSE"
    );
  }

  if (!json?.success || !json?.data) {
    throw new TranscriptionError(
      "Received malformed response from voice backend",
      "MALFORMED_RESPONSE"
    );
  }

  return json.data as VoiceAgentResult;
}

/**
 * Transform existing note text into a different session mode (Flow 2: Post-Transformation)
 */
export async function transformNoteMode(
  text: string,
  mode: SessionMode
): Promise<VoiceAgentResult> {
  const rawEnv = process.env.EXPO_PUBLIC_BACKEND_URL;
  const backendBaseUrl =
    rawEnv && !rawEnv.includes("172.19.80.1") ? rawEnv : DEFAULT_BACKEND_URL;
  const endpoint = `${backendBaseUrl}/api/v1/agent/transform`;

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, mode }),
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => null);
      throw new TranscriptionError(
        errJson?.error?.message || `Server returned ${res.status}`,
        "SERVER_ERROR"
      );
    }

    const json = await res.json();
    if (!json?.success || !json?.data) {
      throw new TranscriptionError("Malformed response from server", "MALFORMED_RESPONSE");
    }

    return json.data as VoiceAgentResult;
  } catch (err: unknown) {
    if (err instanceof TranscriptionError) throw err;
    const msg = err instanceof Error ? err.message : String(err);
    throw new TranscriptionError(`Transform failed: ${msg}`, "NETWORK_FAILED");
  }
}

/**
 * Legacy compatible alias that returns the cleaned text.
 */
export async function transcribeAudio(
  fileUri: string,
  vocabularyPrompt?: string
): Promise<string> {
  const result = await processVoiceWithAgent(fileUri, "quick_clean", vocabularyPrompt);
  return result.cleanedText;
}
