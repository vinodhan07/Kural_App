import { RecordingOptions, RecordingPresets } from "expo-audio";

/**
 * Mono speech at 64 kbps. The backend accepts 25 MB, so this allows about 54 minutes
 * instead of 27, with no loss for transcription.
 */
export const VOICE_RECORDING_OPTIONS: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  numberOfChannels: 1,
  bitRate: 64000,
  web: { ...RecordingPresets.HIGH_QUALITY.web, bitsPerSecond: 64000 },
};
