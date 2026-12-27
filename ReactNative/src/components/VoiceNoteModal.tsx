import React, { useState, useEffect, useRef } from "react";
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import {
  useAudioRecorder,
  useAudioRecorderState,
  requestRecordingPermissionsAsync,
} from "expo-audio";

import { VoiceNote, saveNote, SessionMode } from "@/services/noteStorage";
import { processVoiceWithRetry } from "@/services/transcriptionService";
import { persistAudioFile } from "@/services/audioStorage";
import { setRecordingAudioModeAsync } from "@/services/audioMode";
import { listWords, buildVocabularyPrompt } from "@/services/dictionaryStorage";
import { consumeGuestCredit, getGuestCreditsRemaining } from "@/services/guestCredits";
import { listSnippets } from "@/services/snippetStorage";
import { useAuth } from "@/context/AuthContext";
import { VOICE_RECORDING_OPTIONS } from "@/constants/recording";
import { colors, fonts, radii, spacing } from "@/theme";

interface VoiceNoteModalProps {
  visible: boolean;
  onClose: () => void;
  onNoteCreated: (note: VoiceNote) => void;
}

const MODES: { id: SessionMode; label: string; icon: keyof typeof Ionicons.glyphMap; color: string; desc: string }[] = [
  { id: "action", label: "Tasks", icon: "checkbox-outline", color: "#059669", desc: "Extracts checkable action items & tasks" },
  { id: "quick_clean", label: "Clean", icon: "sparkles", color: "#0284C7", desc: "Transcribes clean, polished thoughts" },
  { id: "meeting", label: "Meeting", icon: "people-outline", color: "#D97706", desc: "Structured discussion recap & agenda" },
  { id: "learning", label: "Learn", icon: "bulb-outline", color: "#7C3AED", desc: "Core concepts & study takeaways" },
];

export const VoiceNoteModal: React.FC<VoiceNoteModalProps> = ({
  visible,
  onClose,
  onNoteCreated,
}) => {
  "use no memo";

  const { user, isAuthenticated, exitGuestMode, refreshGuestCredits } = useAuth();

  const [selectedMode, setSelectedMode] = useState<SessionMode>("action");
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [hasPermission, setHasPermission] = useState(false);

  const recorder = useAudioRecorder(VOICE_RECORDING_OPTIONS);
  const recorderState = useAudioRecorderState(recorder, 100);
  const recordingStartedAt = useRef(0);

  useEffect(() => {
    if (visible) {
      (async () => {
        const { granted } = await requestRecordingPermissionsAsync();
        setHasPermission(granted);
        await setRecordingAudioModeAsync();
      })();
    }
  }, [visible]);

  const durationSec = Math.floor((recorderState.durationMillis ?? 0) / 1000);
  const mins = Math.floor(durationSec / 60);
  const secs = durationSec % 60;
  const timerDisplay = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;

  async function handleStartRecording() {
    if (!isAuthenticated && (await getGuestCreditsRemaining()) <= 0) {
      onClose();
      exitGuestMode();
      return;
    }
    if (!hasPermission) {
      const { granted } = await requestRecordingPermissionsAsync();
      setHasPermission(granted);
      if (!granted) {
        Alert.alert(
          "Microphone Permission",
          "Enable microphone access in Settings to create voice notes."
        );
        return;
      }
    }

    try {
      await setRecordingAudioModeAsync();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setIsRecording(true);
      recordingStartedAt.current = Date.now();
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (err) {
      console.error("Failed to start voice note recording:", err);
      setIsRecording(false);
      Alert.alert("Recording Error", "Unable to start recording. Please try again.");
    }
  }

  async function handleCancelRecording() {
    if (isRecording) {
      try {
        await recorder.stop();
      } catch {
        // ignore
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    }
    setIsRecording(false);
    setIsProcessing(false);
    onClose();
  }

  async function handleFinishAndCreate() {
    if (!isRecording) return;

    try {
      const durationMs = recorderState.durationMillis ?? 0;
      await recorder.stop();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setIsRecording(false);

      const uri = recorder.uri;
      if (!uri) {
        onClose();
        return;
      }

      setIsProcessing(true);

      const [words] = await Promise.all([listWords(), listSnippets()]);
      const vocabularyPrompt = buildVocabularyPrompt(words);

      // Process with Whisper & Agent
      const agentResult = await processVoiceWithRetry(uri, selectedMode, vocabularyPrompt);
      if (!agentResult) {
        setIsProcessing(false);
        return;
      }

      // Save local audio file
      const persistentAudioUri = await persistAudioFile(uri);

      // Convert action items to interactive checklists
      const structuredActionItems = (agentResult.actionItems ?? []).map((item, idx) => ({
        id: `act_${Date.now()}_${idx}`,
        text: item,
        completed: false,
      }));

      // Save note in SQLite
      const newNote = await saveNote({
        text: agentResult.cleanedText || agentResult.rawText || "Voice note",
        category: agentResult.category,
        mode: agentResult.mode,
        summary: agentResult.summary || null,
        actionItems: structuredActionItems,
        keyPoints: agentResult.keyPoints ?? [],
        audioUri: persistentAudioUri,
        durationMs,
        expansionsApplied: 0,
        userId: user?.id,
      });

      if (!isAuthenticated) {
        await consumeGuestCredit();
        await refreshGuestCredits();
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setIsProcessing(false);
      onNoteCreated(newNote);
      onClose();
    } catch (err) {
      console.error("Voice note creation failed:", err);
      setIsProcessing(false);
      Alert.alert(
        "Transcription Failed",
        err instanceof Error ? err.message : "Could not process audio note. Please try again."
      );
    }
  }

  const selectedModeMeta = MODES.find((m) => m.id === selectedMode) ?? MODES[0];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleCancelRecording}>
      <View style={styles.backdrop}>
        <Pressable style={styles.scrim} onPress={isProcessing ? undefined : handleCancelRecording} />

        <View style={styles.modalCard}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <View style={[styles.modeIndicatorDot, { backgroundColor: selectedModeMeta.color }]} />
              <Text style={styles.headerTitle}>Create Voice Note</Text>
            </View>
            <Pressable
              onPress={isProcessing ? undefined : handleCancelRecording}
              hitSlop={8}
              disabled={isProcessing}
            >
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </Pressable>
          </View>

          {/* Mode Selector */}
          <Text style={styles.sectionLabel}>SESSION STRUCTURE</Text>
          <View style={styles.modesRow}>
            {MODES.map((mode) => {
              const isActive = selectedMode === mode.id;
              return (
                <Pressable
                  key={mode.id}
                  style={[
                    styles.modeChip,
                    isActive && {
                      backgroundColor: mode.color + "18",
                      borderColor: mode.color,
                    },
                  ]}
                  onPress={() => !isRecording && !isProcessing && setSelectedMode(mode.id)}
                  disabled={isRecording || isProcessing}
                >
                  <Ionicons
                    name={mode.icon}
                    size={13}
                    color={isActive ? mode.color : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.modeChipText,
                      isActive && { color: mode.color, fontFamily: fonts.bodyMedium },
                    ]}
                  >
                    {mode.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.modeDescription}>{selectedModeMeta.desc}</Text>

          {/* Recording / Processing Center */}
          <View style={styles.centerStage}>
            {isProcessing ? (
              <View style={styles.processingBox}>
                <ActivityIndicator size="large" color={colors.accent} />
                <Text style={styles.processingTitle}>Structuring Note...</Text>
                <Text style={styles.processingSubtitle}>
                  Whisper transcribing & LLaMA extracting action items
                </Text>
              </View>
            ) : isRecording ? (
              <View style={styles.recordingBox}>
                <View style={styles.pulsingMicWrapper}>
                  <View style={styles.pulsingRing} />
                  <Pressable
                    style={styles.activeRecordingButton}
                    onPress={handleFinishAndCreate}
                    accessibilityRole="button"
                    accessibilityLabel="Stop recording and create note"
                  >
                    <Ionicons name="square" size={24} color="#FFFFFF" />
                  </Pressable>
                </View>

                <Text style={styles.timerText}>{timerDisplay}</Text>
                <Text style={styles.recordingStatusText}>Recording in progress... speak naturally</Text>
              </View>
            ) : (
              <View style={styles.idleBox}>
                <Pressable
                  style={styles.startMicButton}
                  onPress={handleStartRecording}
                  accessibilityRole="button"
                  accessibilityLabel="Start recording voice note"
                >
                  <Ionicons name="mic" size={32} color="#FFFFFF" />
                </Pressable>
                <Text style={styles.idleHintText}>Tap microphone to start speaking</Text>
                <Text style={styles.idleSubHint}>
                  Speak tasks, checklists, or meeting points
                </Text>
              </View>
            )}
          </View>

          {/* Action Footer */}
          <View style={styles.footer}>
            {isRecording ? (
              <View style={styles.recordingActionsRow}>
                <Pressable
                  style={styles.cancelRecordBtn}
                  onPress={handleCancelRecording}
                  hitSlop={6}
                >
                  <Text style={styles.cancelRecordBtnText}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={styles.finishRecordBtn}
                  onPress={handleFinishAndCreate}
                  hitSlop={6}
                >
                  <Ionicons name="checkmark" size={18} color="#FFFFFF" />
                  <Text style={styles.finishRecordBtnText}>Create Note</Text>
                </Pressable>
              </View>
            ) : !isProcessing ? (
              <Pressable
                style={styles.closeFooterBtn}
                onPress={handleCancelRecording}
                hitSlop={6}
              >
                <Text style={styles.closeFooterBtnText}>Close</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.md,
  },
  scrim: {
    ...StyleSheet.absoluteFill,
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  headerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  modeIndicatorDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  headerTitle: {
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.textPrimary,
  },
  sectionLabel: {
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 1.5,
    color: colors.textTertiary,
    marginBottom: spacing.xs,
  },
  modesRow: {
    flexDirection: "row",
    gap: 6,
    marginBottom: 6,
  },
  modeChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 7,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
  },
  modeChipText: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textSecondary,
  },
  modeDescription: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textTertiary,
    marginBottom: spacing.lg,
    minHeight: 18,
  },
  centerStage: {
    minHeight: 190,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  idleBox: {
    alignItems: "center",
    justifyContent: "center",
  },
  startMicButton: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: colors.accent,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
    marginBottom: spacing.sm,
  },
  idleHintText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: colors.textPrimary,
    marginTop: 4,
  },
  idleSubHint: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textTertiary,
    marginTop: 2,
    textAlign: "center",
  },
  recordingBox: {
    alignItems: "center",
    justifyContent: "center",
  },
  pulsingMicWrapper: {
    position: "relative",
    width: 76,
    height: 76,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.sm,
  },
  pulsingRing: {
    position: "absolute",
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "#FEE2E2",
    borderWidth: 2,
    borderColor: "#EF4444",
    opacity: 0.6,
  },
  activeRecordingButton: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#EF4444",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#EF4444",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 5,
  },
  timerText: {
    fontFamily: fonts.mono,
    fontSize: 24,
    color: "#EF4444",
    fontWeight: "600",
    letterSpacing: 1,
    marginBottom: 4,
  },
  recordingStatusText: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: "center",
  },
  processingBox: {
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  processingTitle: {
    fontFamily: fonts.display,
    fontSize: 16,
    color: colors.textPrimary,
    marginTop: 6,
  },
  processingSubtitle: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textTertiary,
    textAlign: "center",
    maxWidth: 240,
  },
  footer: {
    marginTop: spacing.xs,
  },
  recordingActionsRow: {
    flexDirection: "row",
    gap: 12,
  },
  cancelRecordBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelRecordBtnText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.textSecondary,
  },
  finishRecordBtn: {
    flex: 2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 11,
    borderRadius: radii.md,
    backgroundColor: colors.heroGreen,
  },
  finishRecordBtnText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: "#FFFFFF",
  },
  closeFooterBtn: {
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  closeFooterBtnText: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.textSecondary,
  },
});
