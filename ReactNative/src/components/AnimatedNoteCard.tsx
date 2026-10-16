import React, { useState } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, {
  FadeInDown,
  FadeIn,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";

import { VoiceNote } from "@/services/noteStorage";
import { NoteCategory, CATEGORIES } from "@/constants/categories";
import AudioPlayer from "@/components/AudioPlayer";
import { formatTimeShort } from "@/utils/dateFormatter";
import { colors, fonts, radii, spacing } from "@/theme";

interface AnimatedNoteCardProps {
  note: VoiceNote;
  index: number;
  isPlaying: boolean;
  onPlay: () => void;
  onPause: () => void;
  onCategoryPress: () => void;
  onEdit: () => void;
  onShare: () => void;
  onCopy: () => void;
  onDelete: () => void;
}

const categoryMetaMap = CATEGORIES.reduce(
  (acc, c) => ({ ...acc, [c.id]: c }),
  {} as Record<NoteCategory, (typeof CATEGORIES)[number]>
);

export const AnimatedNoteCard: React.FC<AnimatedNoteCardProps> = ({
  note,
  index,
  isPlaying,
  onPlay,
  onPause,
  onCategoryPress,
  onEdit,
  onShare,
  onCopy,
  onDelete,
}) => {
  "use no memo";

  const cardScale = useSharedValue(1);
  const [copied, setCopied] = useState(false);

  const cardAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: cardScale.value }],
  }));

  const handlePressIn = () => {
    // eslint-disable-next-line react-hooks/immutability -- Reanimated shared value
    cardScale.value = withSpring(0.99, { damping: 15, stiffness: 220 });
  };

  const handlePressOut = () => {
    // eslint-disable-next-line react-hooks/immutability -- Reanimated shared value
    cardScale.value = withSpring(1, { damping: 15, stiffness: 220 });
  };

  const handleCopyPress = () => {
    onCopy();
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const timeDisplay = formatTimeShort(note.createdAt);
  const wordCount = note.text ? note.text.trim().split(/\s+/).filter(Boolean).length : 0;
  const catMeta = categoryMetaMap[note.category] ?? {
    id: note.category,
    label: note.category,
    icon: "document-text-outline" as const,
    color: "#4B5563",
    bg: "#F3F4F6",
  };

  return (
    <Animated.View
      entering={FadeInDown.springify()
        .damping(16)
        .mass(0.85)
        .delay(Math.min(index, 4) * 60)}
    >
      <Animated.View style={[styles.card, cardAnimatedStyle]}>
        <Pressable onPressIn={handlePressIn} onPressOut={handlePressOut}>
          {/* Card Header: Category Chip + Time/Wordcount Metadata */}
          <View style={styles.cardHeader}>
            <Pressable
              onPress={onCategoryPress}
              hitSlop={6}
              style={[styles.categoryBadge, { backgroundColor: catMeta.bg }]}
              accessibilityRole="button"
              accessibilityLabel={`Category: ${note.category}`}
            >
              <Ionicons name={catMeta.icon} size={12} color={catMeta.color} />
              <Text style={[styles.categoryBadgeText, { color: catMeta.color }]}>
                {catMeta.label}
              </Text>
            </Pressable>

            <Text style={styles.metaText}>
              {wordCount > 0 ? `${wordCount} words · ` : ""}
              {timeDisplay}
            </Text>
          </View>

          {/* Note Transcription Text */}
          <Animated.View entering={FadeIn.duration(340)} style={styles.bodyWrapper}>
            <Text style={styles.noteText}>{note.text}</Text>
          </Animated.View>

          {/* In-App Audio Scrubber Player (if recorded) */}
          {note.audioUri && (
            <View style={styles.playerWrapper}>
              <AudioPlayer
                audioUri={note.audioUri}
                isPlaying={isPlaying}
                onPlay={onPlay}
                onPause={onPause}
                totalDurationMs={note.durationMs}
              />
            </View>
          )}

          {/* Custom Action Bar for My Voice */}
          <View style={styles.actionBar}>
            <View style={styles.leftActions}>
              <Pressable
                style={[styles.actionBtn, copied && styles.actionBtnCopied]}
                onPress={handleCopyPress}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Copy note text"
              >
                <Ionicons
                  name={copied ? "checkmark" : "copy-outline"}
                  size={14}
                  color={copied ? colors.heroGreen : colors.textSecondary}
                />
                <Text style={[styles.actionBtnText, copied && styles.actionBtnTextCopied]}>
                  {copied ? "Copied" : "Copy"}
                </Text>
              </Pressable>

              <Pressable
                style={styles.actionBtn}
                onPress={onEdit}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Edit note"
              >
                <Ionicons name="create-outline" size={14} color={colors.textSecondary} />
                <Text style={styles.actionBtnText}>Edit</Text>
              </Pressable>
            </View>

            <View style={styles.rightActions}>
              <Pressable
                style={styles.iconCircle}
                onPress={onShare}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Share note"
              >
                <Ionicons name="share-outline" size={15} color={colors.textSecondary} />
              </Pressable>

              <Pressable
                style={[styles.iconCircle, styles.deleteCircle]}
                onPress={onDelete}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Delete note"
              >
                <Ionicons name="trash-outline" size={15} color={colors.danger} />
              </Pressable>
            </View>
          </View>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 1,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  categoryBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: 8,
  },
  categoryBadgeText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  metaText: {
    fontFamily: fonts.mono,
    fontSize: 11,
    color: colors.textTertiary,
  },
  bodyWrapper: {
    marginVertical: 4,
  },
  noteText: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
    color: colors.textPrimary,
  },
  playerWrapper: {
    marginTop: spacing.sm,
    marginBottom: 4,
  },
  actionBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  leftActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceRaised,
  },
  actionBtnCopied: {
    backgroundColor: colors.accentMuted,
  },
  actionBtnText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: colors.textSecondary,
  },
  actionBtnTextCopied: {
    color: colors.heroGreen,
    fontWeight: "600",
  },
  rightActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surfaceRaised,
    alignItems: "center",
    justifyContent: "center",
  },
  deleteCircle: {
    backgroundColor: colors.dangerMuted,
  },
});
