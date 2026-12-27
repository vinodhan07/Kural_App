import { Platform } from "react-native";
import { uploadAsync, FileSystemUploadType } from "expo-file-system/legacy";
import { NoteCategory } from "@/constants/categories";
import { getAuthSession } from "@/services/authStorage";
import { authFetch, getAccessToken, refreshSession } from "@/services/session";
import { getGuestId } from "@/services/guestCredits";
import { confirm } from "@/utils/confirm";
import { getAppSettings } from "@/services/settingsStorage";
import { getBackendBaseUrl as getBackendUrl } from "@/services/apiConfig";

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

export async function processVoiceWithAgent(
  fileUri: string,
  mode: SessionMode = "quick_clean",
  vocabularyPrompt?: string
): Promise<VoiceAgentResult> {
  const backendBaseUrl = getBackendUrl();
  const endpoint = `${backendBaseUrl}/api/v1/agent/process`;

  let uploadStatus = 0;
  let responseText = "";

  const [session, settings] = await Promise.all([
    getAuthSession().catch(() => ({ token: null, user: null })),
    getAppSettings(),
  ]);
  const isSignedIn = Boolean(session.token);
  const token = isSignedIn ? await getAccessToken() : null;
  if (isSignedIn && !token) {
    throw new TranscriptionError("Your session has expired. Please sign in again.", "UNAUTHORIZED");
  }

  const upload = async (authHeaders: Record<string, string>): Promise<void> => {
    if (Platform.OS === "web") {
      const audioBlob = await (await fetch(fileUri)).blob();
      const formData = new FormData();
      formData.append("audio", audioBlob, "recording.m4a");
      formData.append("mode", mode);
      formData.append("language", settings.language);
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
          language: settings.language,
          ...(vocabularyPrompt ? { prompt: vocabularyPrompt } : {}),
        },
      });
      uploadStatus = uploadResult.status;
      responseText = uploadResult.body;
    }
  };

  try {
    await upload(
      token
        ? { Authorization: `Bearer ${token}` }
        : { "x-guest-trial": "1", "x-guest-id": await getGuestId() }
    );
    if (uploadStatus === 401 && token) {
      const refreshed = await refreshSession();
      if (refreshed.status === "ok") {
        await upload({ Authorization: `Bearer ${refreshed.token}` });
      }
    }
  } catch (networkError: unknown) {
    console.warn("Voice upload failed:", networkError);
    throw new TranscriptionError(
      "Could not reach KURAL. Check your internet connection and try again.",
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
 * Transcribes a recording and, if that fails, lets the user try again so the
 * recording is not lost. Returns null when the user chooses to discard it.
 */
export async function processVoiceWithRetry(
  fileUri: string,
  mode: SessionMode = "quick_clean",
  vocabularyPrompt?: string
): Promise<VoiceAgentResult | null> {
  for (;;) {
    try {
      return await processVoiceWithAgent(fileUri, mode, vocabularyPrompt);
    } catch (err) {
      if (err instanceof TranscriptionError && err.code === "UNAUTHORIZED") throw err;
      const retry = await confirm({
        title: "Transcription failed",
        message: `${
          err instanceof Error ? err.message : "Something went wrong."
        }\n\nYour recording is still here.`,
        confirmLabel: "Try again",
        cancelLabel: "Discard",
      });
      if (!retry) return null;
    }
  }
}

/**
 * Transform existing note text into a different session mode (Flow 2: Post-Transformation)
 */
export async function transformNoteMode(
  text: string,
  mode: SessionMode
): Promise<VoiceAgentResult> {
  try {
    const settings = await getAppSettings();
    const res = await authFetch("/api/v1/agent/transform", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, mode, language: settings.language }),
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
          "Please sign in to change a note's mode.",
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
