import Groq from "groq-sdk";
import { env } from "../config/env.js";
import {
  SessionMode,
  VoiceAgentOutput,
  VoiceAgentOutputSchema,
} from "../schemas/voiceAgent.js";

const groq = new Groq({ apiKey: env.GROQ_API_KEY });

const MODE_INSTRUCTIONS: Record<SessionMode, string> = {
  quick_clean: `
Focus on removing all spoken filler words ("uh", "um", "like", "you know", "sort of", repeated words, stuttered restarts).
Fix run-on sentences, punctuation, and capitalization while strictly preserving the speaker's original tone and vocabulary.
Provide a crisp 1-sentence headline summary.
`,
  action: `
Analyze the speech for actionable tasks, commitments, reminders, and to-do items.
Extract each task into a clean imperative sentence in the "actionItems" array (maximum 8-10 actionable tasks, e.g., "Send project proposal to Sarah by 2 PM").
Clean the text, remove filler words, and set category to "Tasks" or "Work".
`,
  meeting: `
Structure the speech as a meeting recap.
Extract key discussion topics into "keyPoints" (maximum 6-8 points) and assigned deliverables or decisions into "actionItems" (maximum 6-8 tasks).
Clean the text and set category to "Work".
`,
  learning: `
Structure the speech as a study or brainstorm session.
Extract core concepts, definitions, or insights into "keyPoints".
Clean the text, remove filler words, and set category to "Ideas" or "General".
`,
};

export async function processVoiceAgent(
  rawText: string,
  mode: SessionMode = "quick_clean"
): Promise<VoiceAgentOutput> {
  const wordsSpoken = rawText.trim().split(/\s+/).filter(Boolean).length;

  if (wordsSpoken === 0) {
    return {
      cleanedText: "",
      summary: "Empty recording",
      mode,
      category: "General",
      actionItems: [],
      keyPoints: [],
      wordsSpoken: 0,
      rawText: "",
    };
  }

  const systemPrompt = `You are the My Voice AI Executive Voice Agent.
Your job is to transform raw, spoken voice dictation into clear, polished writing.

SESSION MODE: "${mode.toUpperCase()}"
${MODE_INSTRUCTIONS[mode]}

RULES:
1. Always return a single, valid JSON object matching this exact schema:
{
  "cleanedText": "Polished text with filler words stripped and grammar fixed",
  "summary": "One punchy sentence summarizing the core thought",
  "mode": "${mode}",
  "category": "General" | "Ideas" | "Work" | "Tasks" | "Personal",
  "actionItems": ["task 1", "task 2"],
  "keyPoints": ["key point 1", "key point 2"]
}
2. Never invent facts not present in the user's speech.
3. Preserve the speaker's authentic intent and personality.
4. Output strictly raw JSON with no Markdown backticks, no code fence, and no extra commentary.`;

  const userPrompt = `RAW SPOKEN TRANSCRIPT:\n"""\n${rawText}\n"""`;

  const candidateModels = [
    "openai/gpt-oss-120b",
    "openai/gpt-oss-20b",
    "qwen/qwen3.8-27b",
    "llama-3.3-70b-versatile",
  ];

  for (const model of candidateModels) {
    try {
      const response = await groq.chat.completions.create({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        response_format: { type: "json_object" },
        temperature: 0.2,
        max_tokens: 1500,
      });

      const content = response.choices[0]?.message?.content ?? "{}";
      const rawParsed = JSON.parse(content);

      // Validate strictly against Zod Schema
      const validated = VoiceAgentOutputSchema.parse({
        ...rawParsed,
        mode,
        wordsSpoken,
        rawText,
      });

      return validated;
    } catch (err: unknown) {
      const isNotFound =
        err &&
        typeof err === "object" &&
        "status" in err &&
        (err as { status: number }).status === 404;

      if (isNotFound) {
        // Model not available on this tier/region, fall through to next candidate
        continue;
      }
      console.warn(`⚠️ [AgentService] AI processing with model '${model}' failed:`, err);
    }
  }

  // Resilient fallback if AI schema parse fails
  return {
    cleanedText: rawText,
    summary: rawText.slice(0, 80) + (rawText.length > 80 ? "..." : ""),
    mode,
    category: mode === "action" ? "Tasks" : mode === "meeting" ? "Work" : "General",
    actionItems: [],
    keyPoints: [],
    wordsSpoken,
    rawText,
  };
}
