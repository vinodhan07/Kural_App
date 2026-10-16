import { useEffect, useRef } from "react";
import { View, Text, Pressable, StyleSheet, GestureResponderEvent } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import * as Haptics from "expo-haptics";

import { colors, fonts, radii, spacing } from "@/theme";
import { setPlaybackAudioModeAsync } from "@/services/audioMode";

export type AudioPlayerProps = {
  readonly audioUri: string;
  readonly isPlaying: boolean;
  readonly onPlay: () => void;
  readonly onPause: () => void;
  readonly totalDurationMs?: number;
};

function formatSeconds(totalSecs: number): string {
  const safe = Math.max(0, Math.floor(totalSecs));
  const mm = String(Math.floor(safe / 60)).padStart(2, "0");
  const ss = String(safe % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export default function AudioPlayer({
  audioUri,
  isPlaying,
  onPlay,
  onPause,
  totalDurationMs = 0,
}: AudioPlayerProps) {
  const player = useAudioPlayer(audioUri, { updateInterval: 150 });
  const status = useAudioPlayerStatus(player);
  const progressBarWidthRef = useRef<number>(1);

  // If another note started playing, pause this player instance
  useEffect(() => {
    if (!isPlaying && status.playing) {
      player.pause();
    }
  }, [isPlaying, status.playing, player]);

  // Handle track finishing
  useEffect(() => {
    if (status.didJustFinish) {
      player.seekTo(0);
      player.pause();
      onPause();
    }
  }, [status.didJustFinish, player, onPause]);

  const durationSec = status.duration > 0 ? status.duration : Math.max(1, totalDurationMs / 1000);
  const currentSec = status.currentTime;
  const progressRatio = Math.min(1, Math.max(0, currentSec / durationSec));

  async function handleTogglePlay() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (isPlaying && status.playing) {
      player.pause();
      onPause();
    } else {
      await setPlaybackAudioModeAsync();
      player.play();
      onPlay();
    }
  }

  function handleScrub(e: GestureResponderEvent) {
    const touchX = e.nativeEvent.locationX;
    const width = progressBarWidthRef.current;
    if (width <= 0) return;

    const ratio = Math.min(1, Math.max(0, touchX / width));
    const targetSec = ratio * durationSec;
    Haptics.selectionAsync();
    player.seekTo(targetSec);
  }

  return (
    <View style={styles.container}>
      <Pressable
        style={styles.playButton}
        onPress={handleTogglePlay}
        accessibilityRole="button"
        accessibilityLabel={isPlaying && status.playing ? "Pause recording" : "Play recording"}
      >
        <Ionicons
          name={isPlaying && status.playing ? "pause" : "play"}
          size={16}
          color={colors.bg}
        />
      </Pressable>

      <View style={styles.progressSection}>
        <Pressable
          style={styles.trackContainer}
          onPress={handleScrub}
          onLayout={(e) => {
            progressBarWidthRef.current = e.nativeEvent.layout.width;
          }}
        >
          <View style={styles.trackBackground}>
            <View style={[styles.trackFill, { width: `${progressRatio * 100}%` }]} />
          </View>
        </Pressable>

        <View style={styles.timeRow}>
          <Text style={styles.timeText}>{formatSeconds(currentSec)}</Text>
          <Text style={styles.timeDivider}>/</Text>
          <Text style={styles.timeText}>{formatSeconds(durationSec)}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
    marginTop: spacing.sm,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  playButton: {
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  progressSection: {
    flex: 1,
    justifyContent: "center",
    gap: 4,
  },
  trackContainer: {
    height: 16,
    justifyContent: "center",
  },
  trackBackground: {
    height: 4,
    backgroundColor: colors.border,
    borderRadius: radii.pill,
    overflow: "hidden",
  },
  trackFill: {
    height: "100%",
    backgroundColor: colors.accent,
    borderRadius: radii.pill,
  },
  timeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  timeText: {
    fontFamily: fonts.mono,
    fontSize: 10,
    color: colors.textSecondary,
  },
  timeDivider: {
    fontFamily: fonts.mono,
    fontSize: 10,
    color: colors.textTertiary,
  },
});
