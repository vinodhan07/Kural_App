import { env } from "../config/env.js";
import {
  SessionMode,
  VoiceAgentOutput,
  VoiceAgentOutputSchema,
} from "../schemas/voiceAgent.js";
import { buildVoiceAgentPrompt } from "./prompts/voiceAgent.v1.js";
import { runFakeCompletion, runFakeTranscription } from "./providers/fake.js";
import { runGroqCompletion, runGroqTranscription } from "./providers/groq.js";
import { inspectForPromptInjection } from "../security/injectionGuard.js";
import { traceLlmCall } from "../observability/tracer.js";

export interface GatewayResult {
  output: VoiceAgentOutput;
  model: string;
  promptVersion: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  latencyMs: number;
  fallbackUsed: boolean;
  injectionFlagged: boolean;
}

const GROQ_CANDIDATE_MODELS = [
  "openai/gpt-oss-120b",
  "qwen/qwen3.8-27b",
  "openai/gpt-oss-20b",
  "llama-3.3-70b-versatile",
];

const MAX_OUTPUT_TOKENS = 1500;

/** Model name reported when every provider failed and the raw text is returned. */
export const DEGRADED_MODEL = "degraded-fallback";

function estimateCostUsd(inputTokens: number, outputTokens: number): number {
  return Number(((inputTokens * 0.15 + outputTokens * 0.6) / 1_000_000).toFixed(6));
}

export async function gatewayTranscribeAudio(
  filePath: string,
  options: { prompt?: string; language?: string; originalFilename?: string } = {}
): Promise<string> {
  if (env.LLM_FAKE) {
    return runFakeTranscription(options.originalFilename || filePath);
  }
  return runGroqTranscription(filePath, options);
}

export async function gatewayRunVoiceAgent(params: {
  rawText: string;
  mode: SessionMode;
  userId: string;
  language?: string;
  requestId?: string;
}): Promise<GatewayResult> {
  const start = Date.now();
  const { rawText, mode, userId, language, requestId } = params;
  const wordsSpoken = rawText.trim().split(/\s+/).filter(Boolean).length;

  const { systemPrompt, userPrompt, version } = buildVoiceAgentPrompt(rawText, mode, language);
  const injection = inspectForPromptInjection(rawText);

  if (wordsSpoken === 0) {
    return {
      output: {
        cleanedText: "",
        summary: "Empty recording",
        mode,
        category: "General",
        actionItems: [],
        keyPoints: [],
        wordsSpoken: 0,
        rawText: "",
      },
      model: "none",
      promptVersion: version,
      inputTokens: 0,
      outputTokens: 0,
      costUsd: 0,
      latencyMs: Date.now() - start,
      fallbackUsed: false,
      injectionFlagged: false,
    };
  }

  if (env.LLM_FAKE) {
    const fakeRes = await runFakeCompletion(rawText, mode);
    const parsed = VoiceAgentOutputSchema.parse({
      ...JSON.parse(fakeRes.rawJson),
      mode,
      wordsSpoken,
      rawText,
    });
    const latencyMs = Date.now() - start;
    await traceLlmCall({
      userId,
      requestId,
      feature: "voice_agent",
      model: fakeRes.model,
      promptVersion: version,
      inputTokens: fakeRes.inputTokens,
      outputTokens: fakeRes.outputTokens,
      costUsd: 0,
      latencyMs,
      cached: false,
      fallbackUsed: false,
      injectionFlagged: injection.flagged,
    });
    return {
      output: parsed,
      model: fakeRes.model,
      promptVersion: version,
      inputTokens: fakeRes.inputTokens,
      outputTokens: fakeRes.outputTokens,
      costUsd: 0,
      latencyMs,
      fallbackUsed: false,
      injectionFlagged: injection.flagged,
    };
  }

  let fallbackUsed = false;
  for (let i = 0; i < GROQ_CANDIDATE_MODELS.length; i++) {
    const model = GROQ_CANDIDATE_MODELS[i];
    if (i > 0) fallbackUsed = true;
    try {
      const completion = await runGroqCompletion(
        model,
        systemPrompt,
        userPrompt,
        MAX_OUTPUT_TOKENS
      );
      const validated = VoiceAgentOutputSchema.parse({
        ...JSON.parse(completion.rawJson),
        mode,
        wordsSpoken,
        rawText,
      });
      const latencyMs = Date.now() - start;
      const costUsd = estimateCostUsd(completion.inputTokens, completion.outputTokens);
      await traceLlmCall({
        userId,
        requestId,
        feature: "voice_agent",
        model: completion.model,
        promptVersion: version,
        inputTokens: completion.inputTokens,
        outputTokens: completion.outputTokens,
        costUsd,
        latencyMs,
        cached: false,
        fallbackUsed,
        injectionFlagged: injection.flagged,
      });
      return {
        output: validated,
        model: completion.model,
        promptVersion: version,
        inputTokens: completion.inputTokens,
        outputTokens: completion.outputTokens,
        costUsd,
        latencyMs,
        fallbackUsed,
        injectionFlagged: injection.flagged,
      };
    } catch {
      continue;
    }
  }

  // Graceful degradation if all Groq models fail
  const latencyMs = Date.now() - start;
  const degraded: VoiceAgentOutput = {
    cleanedText: rawText,
    summary: rawText.slice(0, 80) + (rawText.length > 80 ? "..." : ""),
    mode,
    category: mode === "action" ? "Tasks" : mode === "meeting" ? "Work" : "General",
    actionItems: [],
    keyPoints: [],
    wordsSpoken,
    rawText,
  };
  await traceLlmCall({
    userId,
    requestId,
    feature: "voice_agent",
    model: DEGRADED_MODEL,
    promptVersion: version,
    inputTokens: 0,
    outputTokens: 0,
    costUsd: 0,
    latencyMs,
    cached: false,
    fallbackUsed: true,
    injectionFlagged: injection.flagged,
  });
  return {
    output: degraded,
    model: DEGRADED_MODEL,
    promptVersion: version,
    inputTokens: 0,
    outputTokens: 0,
    costUsd: 0,
    latencyMs,
    fallbackUsed: true,
    injectionFlagged: injection.flagged,
  };
}
