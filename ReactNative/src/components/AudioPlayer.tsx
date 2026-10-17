import { useEffect } from "react";
import { Text, Pressable, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import * as Haptics from "expo-haptics";

import { colors, fonts, radii } from "@/theme";
import { setPlaybackAudioModeAsync } from "@/services/audioMode";

export type AudioPlayerProps = {
  readonly audioUri: string;
  readonly isPlaying: boolean;
  readonly onPlay: () => void;
  readonly onPause: () => void;
  readonly totalDurationMs?: number;
};

function formatSec(totalSecs: number): string {
  const safe = Math.max(0, Math.floor(totalSecs));
  const mm = Math.floor(safe / 60);
  const ss = safe % 60;
  return `${mm}:${String(ss).padStart(2, "0")}`;
}

export default function AudioPlayer({
  audioUri,
  isPlaying,
  onPlay,
  onPause,
  totalDurationMs = 0,
}: AudioPlayerProps) {
  const player = useAudioPlayer(audioUri, { updateInterval: 200 });
  const status = useAudioPlayerStatus(player);

  useEffect(() => {
    if (!isPlaying && status.playing) {
      player.pause();
    }
  }, [isPlaying, status.playing, player]);

  useEffect(() => {
    if (status.didJustFinish) {
      player.seekTo(0);
      player.pause();
      onPause();
    }
  }, [status.didJustFinish, player, onPause]);

  const durationSec =
    status.duration > 0 ? status.duration : Math.max(1, totalDurationMs / 1000);
  const currentSec = status.currentTime;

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

  const isCurrentPlaying = isPlaying && status.playing;

  return (
    <Pressable
      style={[styles.pillBtn, isCurrentPlaying && styles.pillBtnPlaying]}
      onPress={handleTogglePlay}
      accessibilityRole="button"
      accessibilityLabel={isCurrentPlaying ? "Pause audio recording" : "Play audio recording"}
    >
      <Ionicons
        name={isCurrentPlaying ? "pause" : "play"}
        size={11}
        color={isCurrentPlaying ? colors.heroGreen : colors.textSecondary}
      />
      <Text style={[styles.pillText, isCurrentPlaying && styles.pillTextPlaying]}>
        {isCurrentPlaying
          ? `${formatSec(currentSec)} / ${formatSec(durationSec)}`
          : formatSec(durationSec)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pillBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4.5,
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pillBtnPlaying: {
    backgroundColor: "rgba(15, 109, 86, 0.08)",
    borderColor: colors.heroGreen,
  },
  pillText: {
    fontFamily: fonts.mono,
    fontSize: 11,
    color: colors.textSecondary,
  },
  pillTextPlaying: {
    color: colors.heroGreen,
    fontWeight: "600",
  },
});
