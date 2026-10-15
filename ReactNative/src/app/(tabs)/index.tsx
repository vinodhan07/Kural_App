import { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, Pressable, FlatList, ActivityIndicator, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import {
  useAudioRecorder,
  useAudioRecorderState,
  RecordingPresets,
  setAudioModeAsync,
  requestRecordingPermissionsAsync,
} from "expo-audio";
import Animated, { useSharedValue, useAnimatedStyle, withSpring, FadeInDown } from "react-native-reanimated";

import { transcribeAudio } from "@/services/transcriptionService";
import { deleteNote, listNotes, saveNote, VoiceNote } from "@/services/noteStorage";
import { listWords, buildVocabularyPrompt } from "@/services/dictionaryStorage";
import { listSnippets, expandText } from "@/services/snippetStorage";
import { colors, fonts, radii, spacing } from "@/theme";
import VoiceWaveform from "@/components/VoiceWaveform";

type Status = "idle" | "recording" | "transcribing";

export default function Index() {
  "use no memo";

  const [status, setStatus] = useState<Status>("idle");
  const [notes, setNotes] = useState<VoiceNote[]>([]);
  const [hasPermission, setHasPermission] = useState(false);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 100);

  const buttonScale = useSharedValue(1);
  const recordingStartedAt = useRef(0);

  const refreshNotes = useCallback(async () => {
    const stored = await listNotes();
    setNotes(stored);
  }, []);

  useEffect(() => {
    (async () => {
      const { granted } = await requestRecordingPermissionsAsync();
      setHasPermission(granted);
      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: true,
      });
      await refreshNotes();
    })();
  }, [refreshNotes]);

  const buttonStyle = useAnimatedStyle(() => ({
    transform: [{ scale: buttonScale.value }],
  }));

  async function startRecording() {
    if (!hasPermission) {
      const { granted } = await requestRecordingPermissionsAsync();
      setHasPermission(granted);
      if (!granted) {
        Alert.alert(
          "Microphone access needed",
          "Enable microphone access in Settings to use voice dictation."
        );
        return;
      }
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    // eslint-disable-next-line react-hooks/immutability -- Reanimated shared value, not React state
    buttonScale.value = withSpring(0.9);
    setStatus("recording");
    recordingStartedAt.current = Date.now();

    await recorder.prepareToRecordAsync();
    recorder.record();
  }

  async function stopRecording() {
    if (status !== "recording") return;

    // eslint-disable-next-line react-hooks/immutability -- Reanimated shared value, not React state
    buttonScale.value = withSpring(1);

    const durationMs = Date.now() - recordingStartedAt.current;
    await recorder.stop();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const uri = recorder.uri;
    if (!uri) {
      setStatus("idle");
      return;
    }

    setStatus("transcribing");
    try {
      const [words, snippets] = await Promise.all([listWords(), listSnippets()]);
      const vocabularyPrompt = buildVocabularyPrompt(words);
      const rawText = await transcribeAudio(uri, vocabularyPrompt);
      const { text, count: expansionsApplied } = expandText(rawText, snippets);
      if (text) {
        const note = await saveNote(text, durationMs, expansionsApplied);
        setNotes((prev) => [note, ...prev]);
      }
    } catch (error) {
      console.error("Voice note failed:", error);
      const message =
        error instanceof Error ? error.message : "Something went wrong. Please try again.";
      Alert.alert("Transcription failed", message);
    } finally {
      setStatus("idle");
    }
  }

  async function handleMicPress() {
    if (status === "recording") {
      await stopRecording();
    } else if (status === "idle") {
      await startRecording();
    }
  }

  async function copyNote(text: string) {
    await Clipboard.setStringAsync(text);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }

  async function removeNote(id: number) {
    await deleteNote(id);
    setNotes((prev) => prev.filter((note) => note.id !== id));
  }

  const isRecording = status === "recording";
  const isBusy = status === "transcribing";
  const durationSeconds = Math.floor((recorderState.durationMillis ?? 0) / 1000);
  const mm = String(Math.floor(durationSeconds / 60)).padStart(2, "0");
  const ss = String(durationSeconds % 60).padStart(2, "0");

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>MY VOICE</Text>
        <Text style={styles.title}>Speak it. See it.</Text>
      </View>

      <FlatList
        style={styles.list}
        contentContainerStyle={styles.listContent}
        data={notes}
        keyExtractor={(item) => String(item.id)}
        ListEmptyComponent={
          <Text style={styles.placeholderText}>Your transcribed notes will appear here.</Text>
        }
        renderItem={({ item, index }) => (
          <Animated.View
            entering={FadeInDown.duration(320).delay(Math.min(index, 4) * 40)}
            style={styles.noteCard}
          >
            <Text style={styles.noteTimestamp}>{new Date(item.createdAt).toLocaleString()}</Text>
            <Text style={styles.noteText}>{item.text}</Text>
            <View style={styles.noteActions}>
              <Pressable onPress={() => copyNote(item.text)}>
                <Text style={styles.noteActionText}>Copy</Text>
              </Pressable>
              <Pressable onPress={() => removeNote(item.id)}>
                <Text style={styles.noteActionTextDanger}>Delete</Text>
              </Pressable>
            </View>
          </Animated.View>
        )}
      />

      <View style={styles.micArea}>
        <View style={styles.trackerSlot}>
          {status !== "idle" ? (
            <>
              <VoiceWaveform active={isRecording} color={colors.accent} barCount={13} height={44} />
              <Text style={styles.durationText}>
                {isRecording ? `${mm}:${ss}` : "transcribing"}
              </Text>
            </>
          ) : (
            <VoiceWaveform active={false} color={colors.textTertiary} barCount={13} height={44} />
          )}
        </View>

        <Animated.View style={buttonStyle}>
          <Pressable
            style={[styles.micButton, isRecording && styles.micButtonActive]}
            disabled={isBusy}
            onPress={handleMicPress}
          >
            {isBusy ? <ActivityIndicator color={colors.bg} /> : <View style={styles.micIcon} />}
          </Pressable>
        </Animated.View>

        <Text style={styles.hintText}>
          {isRecording ? "Tap to stop and save" : isBusy ? "Transcribing…" : "Tap to start speaking"}
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  header: {
    paddingTop: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  eyebrow: {
    fontFamily: fonts.mono,
    fontSize: 11,
    letterSpacing: 2,
    color: colors.accent,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 30,
    color: colors.textPrimary,
    marginTop: 4,
  },
  list: {
    flex: 1,
    marginTop: spacing.lg,
    marginHorizontal: spacing.lg,
  },
  listContent: {
    paddingBottom: spacing.lg,
    gap: spacing.sm,
  },
  placeholderText: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.textTertiary,
    textAlign: "center",
    marginTop: 40,
  },
  noteCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  noteTimestamp: {
    fontFamily: fonts.mono,
    fontSize: 11,
    color: colors.textTertiary,
    marginBottom: 6,
  },
  noteText: {
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 23,
    color: colors.textPrimary,
  },
  noteActions: {
    flexDirection: "row",
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  noteActionText: {
    fontFamily: fonts.bodySemiBold,
    color: colors.accent,
    fontSize: 13,
  },
  noteActionTextDanger: {
    fontFamily: fonts.bodySemiBold,
    color: colors.danger,
    fontSize: 13,
  },
  micArea: {
    alignItems: "center",
    paddingVertical: spacing.lg,
    paddingBottom: 40,
  },
  trackerSlot: {
    height: 70,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },
  durationText: {
    fontFamily: fonts.mono,
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 8,
  },
  micButton: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: colors.accent,
    shadowOpacity: 0.45,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
  },
  micButtonActive: {
    backgroundColor: colors.danger,
    shadowColor: colors.danger,
  },
  micIcon: {
    width: 22,
    height: 32,
    borderRadius: 11,
    backgroundColor: colors.bg,
  },
  hintText: {
    fontFamily: fonts.body,
    marginTop: spacing.md,
    color: colors.textSecondary,
    fontSize: 13,
  },
});
