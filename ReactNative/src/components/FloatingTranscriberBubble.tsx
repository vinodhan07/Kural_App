import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Image,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import {
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { useAuth } from "@/context/AuthContext";
import { processVoiceWithRetry } from "@/services/transcriptionService";
import { saveNote } from "@/services/noteStorage";
import { syncNotes } from "@/services/notesSync";
import { consumeGuestCredit, getGuestCreditsRemaining } from "@/services/guestCredits";
import {
  getAppSettings,
  PreferredLanguage,
  saveAppSettings,
} from "@/services/settingsStorage";
import { VOICE_RECORDING_OPTIONS } from "@/constants/recording";
import { colors, fonts, radii, spacing } from "@/theme";

const BUBBLE_SIZE = 56;

const LANG_BADGE: Record<PreferredLanguage, string> = {
  auto: "Tanglish → English",
  ta: "Tamil (தமிழ்)",
  en: "English",
};

const LANG_ORDER: PreferredLanguage[] = ["auto", "ta", "en"];

export const FloatingTranscriberBubble: React.FC = () => {
  const { width, height } = useWindowDimensions();
  const { isAuthenticated, isGuestMode, user, exitGuestMode, refreshGuestCredits } = useAuth();

  const [enabled, setEnabled] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [language, setLanguage] = useState<PreferredLanguage>("auto");
  const [isProcessing, setIsProcessing] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);

  const recorder = useAudioRecorder(VOICE_RECORDING_OPTIONS);
  const recorderState = useAudioRecorderState(recorder, 120);
  const startedAtRef = useRef(0);

  const [pos] = useState(
    () =>
      new Animated.ValueXY({
        x: Math.max(16, width - BUBBLE_SIZE - 16),
        y: Math.max(120, Math.round(height * 0.42)),
      })
  );

  const [lastPos, setLastPos] = useState(() => ({
    x: Math.max(16, width - BUBBLE_SIZE - 16),
    y: Math.max(120, Math.round(height * 0.42)),
  }));

  useEffect(() => {
    getAppSettings().then((s) => {
      setEnabled(s.floatingBubbleEnabled);
      setLanguage(s.language);
    });
  }, [expanded]);

  const startRecordingImmediately = async () => {
    if (isProcessing || recorderState.isRecording) return;
    if (!isAuthenticated) {
      const remaining = await getGuestCreditsRemaining();
      if (remaining <= 0) {
        setExpanded(false);
        exitGuestMode();
        return;
      }
    }
    const { granted } = await requestRecordingPermissionsAsync();
    if (!granted) {
      Alert.alert("Microphone Permission", "Please allow microphone access to transcribe.");
      return;
    }
    setTranscript("");
    setCopied(false);
    setSaved(false);
    startedAtRef.current = Date.now();
    await setAudioModeAsync({
      allowsRecording: true,
      playsInSilentMode: true,
    });
    await recorder.prepareToRecordAsync();
    recorder.record();
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, gesture) =>
          Math.abs(gesture.dx) > 5 || Math.abs(gesture.dy) > 5,
        onPanResponderGrant: () => {
          pos.setOffset({ x: lastPos.x, y: lastPos.y });
          pos.setValue({ x: 0, y: 0 });
        },
        onPanResponderMove: Animated.event([null, { dx: pos.x, dy: pos.y }], {
          useNativeDriver: false,
        }),
        onPanResponderRelease: (_, gesture) => {
          pos.flattenOffset();
          const isTap = Math.abs(gesture.dx) < 6 && Math.abs(gesture.dy) < 6;
          if (isTap) {
            if (Platform.OS !== "web") {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }
            setExpanded((prev) => {
              const next = !prev;
              if (next) {
                startRecordingImmediately();
              }
              return next;
            });
            return;
          }
          const nextX = Math.min(Math.max(12, lastPos.x + gesture.dx), width - BUBBLE_SIZE - 12);
          const nextY = Math.min(Math.max(72, lastPos.y + gesture.dy), height - BUBBLE_SIZE - 140);
          setLastPos({ x: nextX, y: nextY });
          Animated.spring(pos, {
            toValue: { x: nextX, y: nextY },
            useNativeDriver: false,
            friction: 7,
          }).start();
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pos, lastPos, width, height]
  );

  if ((!isAuthenticated && !isGuestMode) || !enabled) {
    return null;
  }

  const cycleLanguage = async () => {
    const next = LANG_ORDER[(LANG_ORDER.indexOf(language) + 1) % LANG_ORDER.length];
    setLanguage(next);
    await saveAppSettings({ language: next });
  };

  const handleToggleRecord = async () => {
    if (isProcessing) return;

    if (!recorderState.isRecording) {
      const { granted } = await requestRecordingPermissionsAsync();
      if (!granted) {
        Alert.alert("Microphone Permission", "Please allow microphone access to transcribe.");
        return;
      }
      setTranscript("");
      setCopied(false);
      setSaved(false);
      startedAtRef.current = Date.now();
      await setAudioModeAsync({
      allowsRecording: true,
      playsInSilentMode: true,
    });
    await recorder.prepareToRecordAsync();
      recorder.record();
      if (Platform.OS !== "web") {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }
      return;
    }

    try {
      setIsProcessing(true);
      await recorder.stop();
      const uri = recorder.uri;
      if (!uri) {
        throw new Error("No recording captured");
      }

      const result = await processVoiceWithRetry(uri, "quick_clean", undefined);
      if (!result) return;
      setTranscript(result.cleanedText);
      if (!isAuthenticated) {
        await consumeGuestCredit();
        await refreshGuestCredits();
      }
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (err) {
      Alert.alert(
        "Transcription Failed",
        err instanceof Error ? err.message : "Could not transcribe audio."
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCopy = async () => {
    if (!transcript) return;
    await Clipboard.setStringAsync(transcript);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSaveNote = async () => {
    if (!transcript || saved) return;
    await saveNote({
      text: transcript,
      durationMs: Math.max(1000, Date.now() - startedAtRef.current),
      category: "General",
      mode: "quick_clean",
      userId: user?.id,
    });
    setSaved(true);
    if (user?.id) syncNotes(user.id);
  };

  return (
    <View style={styles.overlayRoot} pointerEvents="box-none">
      {expanded && (
        <View style={styles.floatingCard}>
          <View style={styles.cardHeader}>
            <View style={styles.brandBadge}>
              <Image
                source={require("../../assets/images/icon.png")}
                style={{ width: 18, height: 18, borderRadius: 5 }}
              />
              <Text style={styles.brandText}>KURAL</Text>
            </View>

            <Pressable onPress={cycleLanguage} style={styles.langPill}>
              <Text style={styles.langPillText}>{LANG_BADGE[language]}</Text>
            </Pressable>

            <Pressable onPress={() => setExpanded(false)} hitSlop={8}>
              <Ionicons name="close" size={18} color={colors.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.transcriptBox}>
            {isProcessing ? (
              <View style={styles.centerRow}>
                <ActivityIndicator size="small" color={colors.heroOrange} />
                <Text style={styles.statusText}>Converting speech...</Text>
              </View>
            ) : recorderState.isRecording ? (
              <View style={styles.centerRow}>
                <View style={styles.liveDot} />
                <Text style={styles.statusText}>
                  Listening ({Math.floor((recorderState.durationMillis || 0) / 1000)}s)... Speak in Tanglish, Tamil, or English
                </Text>
              </View>
            ) : transcript ? (
              <Text style={styles.transcriptText} selectable>
                {transcript}
              </Text>
            ) : (
              <Text style={styles.placeholderText}>
                Tap Record to transcribe Tanglish, Tamil, or English and copy into WhatsApp, Meet, or Notes.
              </Text>
            )}
          </View>

          <View style={styles.actionsRow}>
            <Pressable
              style={[
                styles.primaryAction,
                recorderState.isRecording && styles.stopAction,
                isProcessing && { opacity: 0.6 },
              ]}
              onPress={handleToggleRecord}
              disabled={isProcessing}
            >
              <Ionicons
                name={recorderState.isRecording ? "stop" : "mic"}
                size={15}
                color="#FFFFFF"
              />
              <Text style={styles.primaryActionText}>
                {recorderState.isRecording ? "Stop" : transcript ? "Re-record" : "Record"}
              </Text>
            </Pressable>

            {Boolean(transcript) && (
              <>
                <Pressable style={styles.secondaryAction} onPress={handleCopy}>
                  <Ionicons name={copied ? "checkmark" : "copy-outline"} size={14} color={colors.textPrimary} />
                  <Text style={styles.secondaryActionText}>{copied ? "Copied" : "Copy"}</Text>
                </Pressable>

                <Pressable style={styles.secondaryAction} onPress={handleSaveNote}>
                  <Ionicons name={saved ? "checkmark-done" : "bookmark-outline"} size={14} color={colors.heroOrange} />
                  <Text style={styles.secondaryActionText}>{saved ? "Saved" : "Save"}</Text>
                </Pressable>
              </>
            )}
          </View>
        </View>
      )}

      <Animated.View
        style={[
          styles.bubbleWrapper,
          {
            transform: pos.getTranslateTransform(),
          },
        ]}
        {...panResponder.panHandlers}
      >
        <View
          style={[
            styles.bubble,
            recorderState.isRecording && styles.bubbleRecording,
          ]}
        >
          <Ionicons
            name={recorderState.isRecording ? "pulse" : "mic"}
            size={24}
            color="#FFFFFF"
          />
        </View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlayRoot: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999,
  },
  bubbleWrapper: {
    position: "absolute",
    top: 0,
    left: 0,
  },
  bubble: {
    width: BUBBLE_SIZE,
    height: BUBBLE_SIZE,
    borderRadius: BUBBLE_SIZE / 2,
    backgroundColor: colors.heroOrange,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 10,
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  bubbleRecording: {
    backgroundColor: "#EF4444",
    borderColor: "#FEE2E2",
  },
  floatingCard: {
    position: "absolute",
    left: spacing.md,
    right: spacing.md,
    bottom: 92,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
    elevation: 12,
    gap: spacing.sm,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.xs,
  },
  brandBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  brandText: {
    fontFamily: fonts.display,
    fontSize: 13,
    color: colors.textPrimary,
    letterSpacing: 0.6,
  },
  langPill: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  langPillText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
    color: colors.heroOrange,
  },
  transcriptBox: {
    backgroundColor: colors.bg,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: spacing.sm + 2,
    minHeight: 70,
    justifyContent: "center",
  },
  centerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#EF4444",
  },
  statusText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.textPrimary,
    flex: 1,
  },
  transcriptText: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textPrimary,
  },
  placeholderText: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: colors.textSecondary,
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  primaryAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.heroOrange,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  stopAction: {
    backgroundColor: "#EF4444",
  },
  primaryActionText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    color: "#FFFFFF",
  },
  secondaryAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  secondaryActionText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: colors.textPrimary,
  },
});
