import { setAudioModeAsync } from "expo-audio";

type AudioModeState = "idle" | "recording" | "playback";

let currentMode: AudioModeState = "idle";

/**
 * Configures audio hardware for microphone recording.
 * On Android, this requests audio focus and routes through recording channels.
 */
export async function setRecordingAudioModeAsync(): Promise<void> {
  if (currentMode === "recording") {
    return;
  }
  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
      allowsRecording: true,
    });
    currentMode = "recording";
  } catch (error) {
    console.warn("Failed to set recording audio mode:", error);
  }
}

/**
 * Configures audio hardware for media playback.
 * On Android, setting allowsRecording: false routes audio to the media loudspeaker
 * rather than the telephony earpiece.
 */
export async function setPlaybackAudioModeAsync(): Promise<void> {
  if (currentMode === "playback") {
    return;
  }
  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
      allowsRecording: false,
    });
    currentMode = "playback";
  } catch (error) {
    console.warn("Failed to set playback audio mode:", error);
  }
}
