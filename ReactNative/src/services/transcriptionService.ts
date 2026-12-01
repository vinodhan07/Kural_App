import { Platform } from "react-native";
import { uploadAsync, FileSystemUploadType } from "expo-file-system/legacy";
import { NoteCategory } from "@/constants/categories";
import { getAuthSession } from "@/services/authStorage";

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

function getBackendUrl(): string {
  if (__DEV__) {
    if (Platform.OS === "web") {
      return "http://localhost:5000";
    }
    return "http://192.168.1.5:5000";
  }
  const url = process.env.EXPO_PUBLIC_BACKEND_URL;
  if (!url) {
    throw new TranscriptionError(
      "Backend URL not configured. Please set EXPO_PUBLIC_BACKEND_URL in your .env",
      "CONFIG_ERROR"
    );
  }
  return url.replace(/\/+$/, "");
}

export async function processVoiceWithAgent(
  fileUri: string,
  mode: SessionMode = "quick_clean",
  vocabularyPrompt?: string
): Promise<VoiceAgentResult> {
  const backendBaseUrl = getBackendUrl();
  const endpoint = `${backendBaseUrl}/api/v1/agent/process`;

  let uploadStatus: number;
  let responseText: string;

  const session = await getAuthSession().catch(() => ({ token: null, user: null }));
  const authHeaders: Record<string, string> = session.token
    ? { Authorization: `Bearer ${session.token}` }
    : {};

  try {
    if (Platform.OS === "web") {
      const audioBlob = await (await fetch(fileUri)).blob();
      const formData = new FormData();
      formData.append("audio", audioBlob, "recording.m4a");
      formData.append("mode", mode);
      if (vocabularyPrompt) {
        formData.append("prompt", vocabularyPrompt);
      }
      const res = await fetch(endpoint, {
        method: "POST",
        headers: authHeaders,
        body: formData,
      });
      uploadStatus = res.status;
      responseText = await res.text();
    } else {
      const uploadResult = await uploadAsync(endpoint, fileUri, {
        uploadType: FileSystemUploadType.MULTIPART,
        fieldName: "audio",
        mimeType: "audio/m4a",
        headers: authHeaders,
        parameters: {
          mode,
          ...(vocabularyPrompt ? { prompt: vocabularyPrompt } : {}),
        },
      });
      uploadStatus = uploadResult.status;
      responseText = uploadResult.body;
    }
  } catch (networkError: unknown) {
    const reason =
      networkError instanceof Error ? networkError.message : String(networkError);
    throw new TranscriptionError(
      `Cannot connect to voice backend (${backendBaseUrl}): ${reason}`,
      "NETWORK_FAILED"
    );
  }

  if (uploadStatus < 200 || uploadStatus >= 300) {
    if (uploadStatus === 429) {
      throw new TranscriptionError(
        "Rate limit or daily quota reached. Please wait a moment and try again.",
        "RATE_LIMITED"
      );
    }
    if (uploadStatus === 401) {
      throw new TranscriptionError(
        "Your session has expired. Please sign in again.",
        "UNAUTHORIZED"
      );
    }
    if (uploadStatus >= 500) {
      throw new TranscriptionError(
        "Server error. Please try again later.",
        "SERVER_ERROR"
      );
    }
    let errorMessage = "Server error. Please try again later.";
    try {
      const parsedBody = JSON.parse(responseText);
      if (parsedBody?.error?.message && uploadStatus >= 400 && uploadStatus < 500) {
        errorMessage = parsedBody.error.message;
      }
    } catch {
      // ignore
    }
    throw new TranscriptionError(errorMessage, "SERVER_ERROR");
  }

  let json;
  try {
    json = JSON.parse(responseText);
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
  const backendBaseUrl = getBackendUrl();
  const endpoint = `${backendBaseUrl}/api/v1/agent/transform`;

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, mode }),
    });

    if (!res.ok) {
      if (res.status === 429) {
        throw new TranscriptionError(
          "Rate limit or daily quota reached. Please wait a moment and try again.",
          "RATE_LIMITED"
        );
      }
      if (res.status === 401) {
        throw new TranscriptionError(
          "Your session has expired. Please sign in again.",
          "UNAUTHORIZED"
        );
      }
      if (res.status >= 500) {
        throw new TranscriptionError(
          "Server error. Please try again later.",
          "SERVER_ERROR"
        );
      }
      const errJson = await res.json().catch(() => null);
      throw new TranscriptionError(
        errJson?.error?.message || "Server error. Please try again later.",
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
