import React, { useState, useEffect } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, {
  FadeInDown,
  FadeIn,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { VoiceNote, SessionMode } from "@/services/noteStorage";
import { NoteCategory, CATEGORIES } from "@/constants/categories";
import AudioPlayer from "@/components/AudioPlayer";
import { formatTimeShort } from "@/utils/dateFormatter";
import { colors, fonts, radii, spacing } from "@/theme";

interface AnimatedNoteCardProps {
  note: VoiceNote;
  index: number;
  isPlaying?: boolean;
  showPlayback?: boolean;
  showChecklist?: boolean;
  onPlay?: () => void;
  onPause?: () => void;
  onCategoryPress: () => void;
  onModePress?: () => void;
  onEdit: () => void;
  onShare: () => void;
  onCopy: () => void;
  onDelete: () => void;
  onToggleActionItem?: (itemId: string) => void;
}

const categoryMetaMap = CATEGORIES.reduce(
  (acc, c) => ({ ...acc, [c.id]: c }),
  {} as Record<NoteCategory, (typeof CATEGORIES)[number]>
);

const MODE_STYLES: Record<
  SessionMode,
  { label: string; icon: keyof typeof Ionicons.glyphMap; color: string; bg: string; borderColor: string }
> = {
  quick_clean: {
    label: "Clean",
    icon: "sparkles",
    color: "#0284C7",
    bg: "#E0F2FE",
    borderColor: "#BAE6FD",
  },
  action: {
    label: "Tasks",
    icon: "checkbox-outline",
    color: "#059669",
    bg: "#D1FAE5",
    borderColor: "#A7F3D0",
  },
  meeting: {
    label: "Meeting",
    icon: "people-outline",
    color: "#D97706",
    bg: "#FEF3C7",
    borderColor: "#FDE68A",
  },
  learning: {
    label: "Learn",
    icon: "bulb-outline",
    color: "#7C3AED",
    bg: "#EDE9FE",
    borderColor: "#DDD6FE",
  },
};

export const AnimatedNoteCard: React.FC<AnimatedNoteCardProps> = ({
  note,
  index,
  isPlaying = false,
  showPlayback = true,
  showChecklist = true,
  onPlay = () => {},
  onPause = () => {},
  onCategoryPress,
  onModePress,
  onEdit,
  onShare,
  onCopy,
  onDelete,
  onToggleActionItem,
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

  const modeMeta = MODE_STYLES[note.mode] ?? MODE_STYLES.quick_clean;
  const actionItems = note.actionItems ?? [];
  const completedCount = actionItems.filter((item) => item.completed).length;
  const progressRatio = actionItems.length > 0 ? completedCount / actionItems.length : 0;
  const keyPoints = note.keyPoints ?? [];

  const progressWidth = useSharedValue(progressRatio);

  useEffect(() => {
    progressWidth.value = withTiming(progressRatio, { duration: 250 });
  }, [progressRatio, progressWidth]);

  const animatedProgressStyle = useAnimatedStyle(() => ({
    width: `${Math.round(progressWidth.value * 100)}%`,
  }));

  return (
    <Animated.View
      entering={FadeInDown.springify()
        .damping(16)
        .mass(0.85)
        .delay(Math.min(index, 4) * 60)}
    >
      <Animated.View style={[styles.card, cardAnimatedStyle]}>
        <Pressable onPressIn={handlePressIn} onPressOut={handlePressOut}>
          {/* Card Header: Category Chip + Mode Badge + Timestamp */}
          <View style={styles.cardHeader}>
            <View style={styles.badgeCluster}>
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

              <Pressable
                onPress={onModePress}
                hitSlop={6}
                style={[
                  styles.modeBadge,
                  {
                    backgroundColor: modeMeta.bg,
                    borderColor: modeMeta.borderColor,
                    borderWidth: 1,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Mode: ${modeMeta.label}. Tap to convert mode`}
              >
                <Ionicons name={modeMeta.icon} size={11} color={modeMeta.color} />
                <Text style={[styles.modeBadgeText, { color: modeMeta.color }]}>
                  {modeMeta.label}
                </Text>
                {onModePress && (
                  <Ionicons
                    name="chevron-down"
                    size={10}
                    color={modeMeta.color}
                    style={{ marginLeft: 2, opacity: 0.8 }}
                  />
                )}
              </Pressable>
            </View>

            <View style={styles.headerRightGroup}>
              {wordCount > 0 && (
                <Text style={styles.wordCountText}>{wordCount}w</Text>
              )}
              <Text style={styles.metaText}>{timeDisplay}</Text>
            </View>
          </View>

          {/* AI Executive Summary Headline */}
          {note.summary ? (
            <View style={styles.summaryContainer}>
              <Ionicons name="sparkles" size={13} color={colors.accent} />
              <Text style={styles.summaryText}>{note.summary}</Text>
            </View>
          ) : null}

          {/* Note Transcription Text */}
          <Animated.View entering={FadeIn.duration(340)} style={styles.bodyWrapper}>
            <Text style={styles.noteText}>{note.text}</Text>
          </Animated.View>

          {/* Interactive Checkable Action Items Checklist */}
          {showChecklist && actionItems.length > 0 && (
            <View style={styles.actionItemsSection}>
              <View style={styles.actionItemsHeader}>
                <View style={styles.actionItemsTitleGroup}>
                  <Ionicons name="checkbox-outline" size={14} color={colors.heroGreen} />
                  <Text style={styles.actionItemsTitle}>Action Items</Text>
                </View>
                <Text style={styles.actionItemsCount}>
                  {completedCount}/{actionItems.length} completed
                </Text>
              </View>

              {/* Progress Line */}
              <View style={styles.progressBarTrack}>
                <Animated.View
                  style={[
                    styles.progressBarFill,
                    animatedProgressStyle,
                  ]}
                />
              </View>

              {/* Action Item Rows */}
              <View style={styles.actionItemsList}>
                {actionItems.map((item) => (
                  <Pressable
                    key={item.id}
                    style={styles.actionItemRow}
                    onPress={() => onToggleActionItem?.(item.id)}
                    hitSlop={6}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: item.completed }}
                  >
                    <Ionicons
                      name={item.completed ? "checkmark-circle" : "ellipse-outline"}
                      size={18}
                      color={item.completed ? colors.heroGreen : colors.textTertiary}
                    />
                    <Text
                      style={[
                        styles.actionItemText,
                        item.completed && styles.actionItemTextCompleted,
                      ]}
                    >
                      {item.text}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          {/* Key Points Bullet List (Meeting/Learning mode) */}
          {showChecklist && keyPoints.length > 0 && (
            <View style={styles.keyPointsSection}>
              <View style={styles.keyPointsHeader}>
                <Ionicons name="list-outline" size={14} color={colors.accent} />
                <Text style={styles.keyPointsTitle}>Key Points</Text>
              </View>
              {keyPoints.map((point, pIdx) => (
                <View key={`kp_${pIdx}`} style={styles.keyPointRow}>
                  <View style={styles.keyPointDot} />
                  <Text style={styles.keyPointText}>{point}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Custom Action Bar for My Voice (Now hosting the sleek Audio Player pill) */}
          <View style={styles.actionBar}>
            <View style={styles.leftActions}>
              {showPlayback && note.audioUri && (
                <AudioPlayer
                  audioUri={note.audioUri}
                  isPlaying={isPlaying}
                  onPlay={onPlay}
                  onPause={onPause}
                  totalDurationMs={note.durationMs}
                />
              )}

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
  badgeCluster: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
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
  modeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 3.5,
    paddingHorizontal: 7.5,
    borderRadius: 7,
  },
  modeBadgeText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 10.5,
    fontWeight: "600",
  },
  headerRightGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 0,
  },
  wordCountText: {
    fontFamily: fonts.mono,
    fontSize: 10,
    color: colors.textTertiary,
    backgroundColor: colors.surfaceRaised,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  metaText: {
    fontFamily: fonts.mono,
    fontSize: 11,
    color: colors.textTertiary,
  },
  summaryContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    padding: 8,
    borderRadius: 8,
    backgroundColor: "rgba(56, 189, 248, 0.08)",
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.2)",
  },
  summaryText: {
    flex: 1,
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    lineHeight: 18,
    color: colors.textPrimary,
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
  actionItemsSection: {
    marginTop: 10,
    marginBottom: 6,
    padding: 10,
    borderRadius: 12,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  actionItemsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  actionItemsTitleGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  actionItemsTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    color: colors.heroGreen,
    letterSpacing: 0.2,
  },
  actionItemsCount: {
    fontFamily: fonts.mono,
    fontSize: 11,
    color: colors.textTertiary,
  },
  progressBarTrack: {
    height: 3,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderRadius: 1.5,
    overflow: "hidden",
    marginBottom: 8,
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: colors.heroGreen,
    borderRadius: 1.5,
  },
  actionItemsList: {
    gap: 6,
  },
  actionItemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 3,
  },
  actionItemText: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 13.5,
    lineHeight: 19,
    color: colors.textPrimary,
  },
  actionItemTextCompleted: {
    textDecorationLine: "line-through",
    color: colors.textTertiary,
    opacity: 0.7,
  },
  keyPointsSection: {
    marginTop: 8,
    marginBottom: 6,
    padding: 10,
    borderRadius: 12,
    backgroundColor: "rgba(15, 23, 42, 0.6)",
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  keyPointsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 6,
  },
  keyPointsTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    color: colors.accent,
  },
  keyPointRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginVertical: 2,
  },
  keyPointDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: colors.accent,
    marginTop: 7,
  },
  keyPointText: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: colors.textSecondary,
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
