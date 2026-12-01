import { gatewayTranscribeAudio } from "../llm/gateway.js";

export interface TranscriptionOptions {
  prompt?: string;
  language?: string;
  originalFilename?: string;
}

export async function transcribeAudioFile(
  filePath: string,
  options: TranscriptionOptions = {}
): Promise<string> {
  return gatewayTranscribeAudio(filePath, options);
}
