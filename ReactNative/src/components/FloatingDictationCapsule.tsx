import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  withSpring,
  Easing,
  FadeIn,
  FadeOut,
} from "react-native-reanimated";

import { colors, fonts, radii, spacing } from "@/theme";
import { SessionMode } from "@/services/transcriptionService";
import ModePickerModal from "@/components/ModePickerModal";
import { useAuth } from "@/context/AuthContext";

interface FloatingDictationCapsuleProps {
  isRecording: boolean;
  isTranscribing: boolean;
  recordingDurationSeconds: number;
  sessionMode?: SessionMode;
  onCycleSessionMode?: () => void;
  onSelectSessionMode?: (mode: SessionMode) => void;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onCancelRecording: () => void;
  onOpenManualNote: () => void;
  onCreditExhausted?: () => void;
}

const WaveformBar: React.FC<{ delay: number; heightMultiplier: number }> = ({
  delay,
  heightMultiplier,
}) => {
  "use no memo";

  const heightAnim = useSharedValue(6);

  useEffect(() => {
    heightAnim.value = withRepeat(
      withSequence(
        withTiming(4 * heightMultiplier, { duration: 150 + delay, easing: Easing.inOut(Easing.quad) }),
        withTiming(20 * heightMultiplier, { duration: 250 + delay, easing: Easing.inOut(Easing.quad) }),
        withTiming(8 * heightMultiplier, { duration: 180 + delay, easing: Easing.inOut(Easing.quad) }),
        withTiming(24 * heightMultiplier, { duration: 220 + delay, easing: Easing.inOut(Easing.quad) }),
        withTiming(6 * heightMultiplier, { duration: 200 + delay, easing: Easing.inOut(Easing.quad) })
      ),
      -1,
      true
    );
  }, [delay, heightMultiplier, heightAnim]);

  const animatedStyle = useAnimatedStyle(() => ({
    height: heightAnim.value,
  }));

  return <Animated.View style={[styles.waveformBar, animatedStyle]} />;
};

const MODE_METAS: Record<
  SessionMode,
  {
    label: string;
    shortLabel: string;
    icon: keyof typeof Ionicons.glyphMap;
    color: string;
    textColor: string;
    borderColor: string;
    bgColor: string;
  }
> = {
  quick_clean: {
    label: "Clean Speech",
    shortLabel: "Clean",
    icon: "sparkles",
    color: "#38BDF8",
    textColor: "#38BDF8",
    borderColor: "#0284C7",
    bgColor: "rgba(2, 132, 199, 0.15)",
  },
  action: {
    label: "Task List",
    shortLabel: "Tasks",
    icon: "checkbox-outline",
    color: "#34D399",
    textColor: "#34D399",
    borderColor: "#059669",
    bgColor: "rgba(5, 150, 105, 0.15)",
  },
  meeting: {
    label: "Meeting Notes",
    shortLabel: "Meeting",
    icon: "people-outline",
    color: "#FBBF24",
    textColor: "#FBBF24",
    borderColor: "#D97706",
    bgColor: "rgba(217, 119, 6, 0.15)",
  },
  learning: {
    label: "Study Concept",
    shortLabel: "Learn",
    icon: "bulb-outline",
    color: "#A78BFA",
    textColor: "#A78BFA",
    borderColor: "#7C3AED",
    bgColor: "rgba(124, 58, 237, 0.15)",
  },
};

export const FloatingDictationCapsule: React.FC<FloatingDictationCapsuleProps> = ({
  isRecording,
  isTranscribing,
  recordingDurationSeconds,
  sessionMode = "quick_clean",
  onCycleSessionMode,
  onSelectSessionMode,
  onStartRecording,
  onStopRecording,
  onCancelRecording,
  onOpenManualNote,
  onCreditExhausted,
}) => {
  "use no memo";

  const { isAuthenticated, guestCredits } = useAuth();
  const [modeModalVisible, setModeModalVisible] = useState(false);
  const currentModeMeta = MODE_METAS[sessionMode] ?? MODE_METAS.quick_clean;
  const pulseAnim = useSharedValue(1);
  const idleBreathAnim = useSharedValue(1);
  const pressScale = useSharedValue(1);

  useEffect(() => {
    if (isRecording) {
      pulseAnim.value = withRepeat(
        withSequence(
          withTiming(1.25, { duration: 600, easing: Easing.inOut(Easing.quad) }),
          withTiming(0.85, { duration: 600, easing: Easing.inOut(Easing.quad) })
        ),
        -1,
        true
      );
    } else {
      pulseAnim.value = 1;
    }
  }, [isRecording, pulseAnim]);

  useEffect(() => {
    if (!isRecording && !isTranscribing) {
      idleBreathAnim.value = withRepeat(
        withSequence(
          withTiming(1.05, { duration: 1300, easing: Easing.inOut(Easing.ease) }),
          withTiming(1.0, { duration: 1300, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        true
      );
    } else {
      idleBreathAnim.value = 1;
    }
  }, [isRecording, isTranscribing, idleBreathAnim]);

  const pulseDotStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseAnim.value }],
  }));

  const idleMicStyle = useAnimatedStyle(() => ({
    transform: [{ scale: idleBreathAnim.value }],
  }));

  const capsulePressStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  const handlePressIn = () => {
    // eslint-disable-next-line react-hooks/immutability -- Reanimated shared value
    pressScale.value = withSpring(0.95, { damping: 15, stiffness: 200 });
  };

  const handlePressOut = () => {
    // eslint-disable-next-line react-hooks/immutability -- Reanimated shared value
    pressScale.value = withSpring(1, { damping: 15, stiffness: 200 });
  };

  const formatTimer = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  return (
    <View style={styles.floatingWrapper} pointerEvents="box-none">
      {isTranscribing ? (
        <Animated.View
          entering={FadeIn.duration(200)}
          exiting={FadeOut.duration(200)}
          style={[styles.capsule, styles.capsuleTranscribing]}
        >
          <ActivityIndicator size="small" color={colors.accent} style={{ marginRight: 10 }} />
          <View>
            <Text style={styles.transcribingTitle}>My Voice Flowing...</Text>
            <Text style={styles.transcribingSub}>Transcribing & Auto-Categorizing</Text>
          </View>
        </Animated.View>
      ) : isRecording ? (
        <Animated.View
          entering={FadeIn.duration(200)}
          exiting={FadeOut.duration(200)}
          style={[styles.capsule, styles.capsuleRecording]}
        >
          {/* Cancel button */}
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={onCancelRecording}
            activeOpacity={0.7}
            accessibilityLabel="Cancel recording"
          >
            <Ionicons name="close" size={18} color={colors.textSecondary} />
          </TouchableOpacity>

          {/* Pulsing live dot */}
          <View style={styles.pulseContainer}>
            <Animated.View style={[styles.recordingDot, pulseDotStyle]} />
          </View>

          {/* Animated 5-bar live waveform */}
          <View style={styles.waveformContainer}>
            <WaveformBar delay={0} heightMultiplier={0.7} />
            <WaveformBar delay={80} heightMultiplier={1.0} />
            <WaveformBar delay={160} heightMultiplier={1.2} />
            <WaveformBar delay={60} heightMultiplier={0.9} />
            <WaveformBar delay={120} heightMultiplier={0.6} />
          </View>

          {/* Timer */}
          <Text style={styles.timerText}>{formatTimer(recordingDurationSeconds)}</Text>

          {/* Stop / Complete button */}
          <TouchableOpacity
            style={styles.stopButton}
            onPress={onStopRecording}
            activeOpacity={0.8}
            accessibilityLabel="Finish recording"
          >
            <Ionicons name="checkmark" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </Animated.View>
      ) : (
        <Animated.View
          entering={FadeIn.duration(200)}
          exiting={FadeOut.duration(200)}
          style={styles.idleRow}
        >
          {/* AI Mode Selector Toggle Button */}
          {(onSelectSessionMode || onCycleSessionMode) && (
            <TouchableOpacity
              style={[
                styles.modeToggleBtn,
                {
                  borderColor: currentModeMeta.borderColor,
                  backgroundColor: currentModeMeta.bgColor,
                },
              ]}
              onPress={() => {
                if (onSelectSessionMode) {
                  setModeModalVisible(true);
                } else if (onCycleSessionMode) {
                  onCycleSessionMode();
                }
              }}
              onLongPress={() => {
                if (onCycleSessionMode) {
                  onCycleSessionMode();
                }
              }}
              activeOpacity={0.8}
              accessibilityLabel={`AI Mode: ${currentModeMeta.label}. Tap to choose mode`}
            >
              <Ionicons name={currentModeMeta.icon} size={15} color={currentModeMeta.color} />
              <Text style={[styles.modeToggleText, { color: currentModeMeta.textColor }]}>
                {currentModeMeta.shortLabel}
              </Text>
              <Ionicons
                name="chevron-down"
                size={10}
                color={currentModeMeta.color}
                style={{ opacity: 0.7 }}
              />
            </TouchableOpacity>
          )}

          {/* Main Floating Mic Capsule with Perpetual Breathing & Spring Press */}
          <Animated.View style={capsulePressStyle}>
            <TouchableOpacity
              style={[
                styles.capsule,
                styles.capsuleIdle,
                !isAuthenticated && guestCredits <= 0 && { borderColor: "rgba(239, 68, 68, 0.4)" },
              ]}
              onPress={() => {
                if (!isAuthenticated && guestCredits <= 0) {
                  if (onCreditExhausted) {
                    onCreditExhausted();
                  }
                  return;
                }
                onStartRecording();
              }}
              onPressIn={handlePressIn}
              onPressOut={handlePressOut}
              activeOpacity={0.9}
              accessibilityLabel={!isAuthenticated && guestCredits <= 0 ? "Credits exhausted. Tap to sign in" : "Tap to speak"}
            >
              <Animated.View
                style={[
                  styles.micCircle,
                  idleMicStyle,
                  !isAuthenticated && guestCredits <= 0 && { backgroundColor: "#EF4444" },
                ]}
              >
                <Ionicons
                  name={!isAuthenticated && guestCredits <= 0 ? "lock-closed" : "mic"}
                  size={18}
                  color="#FFFFFF"
                />
              </Animated.View>
              <View style={styles.idleTextContainer}>
                <Text style={styles.idleMainText}>
                  {!isAuthenticated && guestCredits <= 0 ? "Free Limit Reached" : "Tap to Flow"}
                </Text>
                <Text
                  style={[
                    styles.idleSubText,
                    !isAuthenticated && guestCredits <= 0 && { color: "#F87171" },
                  ]}
                >
                  {currentModeMeta.shortLabel} · {isAuthenticated ? "Unlimited" : `${guestCredits} free left`}
                </Text>
              </View>
            </TouchableOpacity>
          </Animated.View>

          {/* Companion Quick Note Button */}
          <TouchableOpacity
            style={styles.manualNoteBtn}
            onPress={onOpenManualNote}
            activeOpacity={0.8}
            accessibilityLabel="Create quick note"
          >
            <Ionicons name="create-outline" size={20} color={colors.accent} />
          </TouchableOpacity>
        </Animated.View>
      )}

      {/* Session Mode Selector Modal */}
      {onSelectSessionMode && (
        <ModePickerModal
          visible={modeModalVisible}
          currentMode={sessionMode}
          onClose={() => setModeModalVisible(false)}
          onSelect={(mode) => onSelectSessionMode(mode)}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  floatingWrapper: {
    position: "absolute",
    bottom: Platform.OS === "ios" ? 18 : 14,
    left: 0,
    right: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.sm,
    zIndex: 999,
  },
  idleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  capsule: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingVertical: 8,
    paddingHorizontal: 16,
    ...Platform.select({
      ios: {
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  capsuleIdle: {
    paddingVertical: 8,
    paddingHorizontal: 18,
    minWidth: 172,
  },
  micCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.heroOrange,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  idleTextContainer: {
    justifyContent: "center",
  },
  idleMainText: {
    fontFamily: fonts.display,
    fontSize: 14,
    color: colors.textPrimary,
  },
  idleSubText: {
    fontFamily: fonts.mono,
    fontSize: 10,
    color: colors.textTertiary,
  },
  manualNoteBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      ios: {
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 6,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  modeToggleBtn: {
    height: 48,
    paddingHorizontal: 13,
    borderRadius: 24,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1.5,
    borderColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    ...Platform.select({
      ios: {
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 6,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  modeToggleText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12.5,
    letterSpacing: 0.2,
  },
  capsuleRecording: {
    borderColor: colors.heroOrange,
    backgroundColor: colors.surfaceRaised,
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: spacing.sm,
  },
  cancelButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  pulseContainer: {
    width: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  recordingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.heroOrange,
  },
  waveformContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    height: 28,
    paddingHorizontal: 4,
  },
  waveformBar: {
    width: 3.5,
    borderRadius: 2,
    backgroundColor: colors.heroOrange,
  },
  timerText: {
    fontFamily: fonts.mono,
    fontSize: 14,
    color: colors.textPrimary,
    minWidth: 44,
  },
  stopButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.heroOrange,
    alignItems: "center",
    justifyContent: "center",
  },
  capsuleTranscribing: {
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  transcribingTitle: {
    fontFamily: fonts.display,
    fontSize: 13,
    color: colors.textPrimary,
  },
  transcribingSub: {
    fontFamily: fonts.mono,
    fontSize: 10,
    color: colors.heroOrange,
    marginTop: 1,
  },
});
