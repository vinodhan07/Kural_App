import { SessionMode, VoiceCategory } from "../../schemas/voiceAgent.js";

export interface ProviderCompletionResult {
  rawJson: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
}

const FILLER_REGEX = /\b(um+|uh+|er+|ah+|like,?\s+you know|you know,?|sort of)\b,?\s*/gi;

function cleanFakeSpeech(rawText: string): string {
  const cleaned = rawText
    .replace(FILLER_REGEX, " ")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([,.!?])/g, "$1")
    .replace(/^[,\s]+/, "")
    .trim();
  return cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : "";
}

export async function runFakeCompletion(
  rawText: string,
  mode: SessionMode
): Promise<ProviderCompletionResult> {
  const cleaned = cleanFakeSpeech(rawText);
  const category: VoiceCategory =
    mode === "action"
      ? "Tasks"
      : mode === "meeting"
        ? "Work"
        : mode === "learning"
          ? "Ideas"
          : "General";

  const actionItems =
    mode === "action" || mode === "meeting"
      ? [cleaned.slice(0, 80) || "Follow up on recorded note"]
      : [];

  const keyPoints =
    mode === "meeting" || mode === "learning"
      ? [cleaned.slice(0, 80) || "Captured key thought"]
      : [];

  const payload = {
    cleanedText: cleaned || rawText,
    summary: (cleaned || rawText).slice(0, 90) || "Voice note processed",
    mode,
    category,
    actionItems,
    keyPoints,
  };

  return {
    rawJson: JSON.stringify(payload),
    model: "fake-voice-agent-v1",
    inputTokens: Math.max(10, Math.ceil(rawText.length / 4)),
    outputTokens: Math.max(15, Math.ceil(JSON.stringify(payload).length / 4)),
  };
}

export async function runFakeTranscription(filename: string): Promise<string> {
  return `Um, this is a simulated transcription from ${filename}. Please send the project update by 5 PM.`;
}
