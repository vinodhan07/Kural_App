import { SessionMode, VoiceAgentOutput } from "../schemas/voiceAgent.js";
import { gatewayRunVoiceAgent } from "../llm/gateway.js";

export async function processVoiceAgent(
  rawText: string,
  mode: SessionMode = "quick_clean",
  userId: string = "system",
  requestId?: string
): Promise<VoiceAgentOutput> {
  const res = await gatewayRunVoiceAgent({
    rawText,
    mode,
    userId,
    requestId,
  });
  return res.output;
}
