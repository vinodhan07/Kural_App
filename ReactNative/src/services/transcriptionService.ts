import { File } from "expo-file-system";

const GROQ_TRANSCRIPTION_URL = "https://api.groq.com/openai/v1/audio/transcriptions";
const GROQ_MODEL = "whisper-large-v3-turbo";

export class TranscriptionError extends Error {}

export async function transcribeAudio(fileUri: string, vocabularyPrompt?: string): Promise<string> {
  const apiKey = process.env.EXPO_PUBLIC_GROQ_API_KEY;
  if (!apiKey) {
    throw new TranscriptionError(
      "Missing EXPO_PUBLIC_GROQ_API_KEY. Add it to a .env file at the project root and restart the dev server."
    );
  }

  const file = new File(fileUri);
  const form = new FormData();
  form.append("file", file, "recording.m4a");
  form.append("model", GROQ_MODEL);
  form.append("response_format", "json");
  if (vocabularyPrompt) {
    form.append("prompt", vocabularyPrompt);
  }

  let response: Response;
  try {
    response = await fetch(GROQ_TRANSCRIPTION_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: form,
    });
  } catch (networkError) {
    const reason =
      networkError instanceof Error ? networkError.message : String(networkError);
    throw new TranscriptionError(`Network request failed: ${reason}`);
  }

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new TranscriptionError(`Transcription failed (${response.status}): ${body}`);
  }

  const rawBody = await response.text();
  let data: { text?: string };
  try {
    data = JSON.parse(rawBody) as { text?: string };
  } catch {
    throw new TranscriptionError(`Unexpected response from server: ${rawBody.slice(0, 200)}`);
  }
  return data.text?.trim() ?? "";
}
