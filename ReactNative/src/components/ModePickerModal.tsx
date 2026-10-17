import React from "react";
import { View, Text, Pressable, Modal, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { SessionMode } from "@/services/transcriptionService";
import { colors, fonts, radii, spacing } from "@/theme";

export interface ModeOption {
  readonly id: SessionMode;
  readonly label: string;
  readonly shortLabel: string;
  readonly icon: keyof typeof Ionicons.glyphMap;
  readonly color: string;
  readonly bg: string;
  readonly desc: string;
}

export const SESSION_MODES: readonly ModeOption[] = [
  {
    id: "quick_clean",
    label: "Clean Speech",
    shortLabel: "Clean",
    icon: "sparkles",
    color: "#38BDF8",
    bg: "rgba(2, 132, 199, 0.18)",
    desc: "Strips filler words, fixes grammar, and crafts a crisp 1-sentence headline.",
  },
  {
    id: "action",
    label: "Task List",
    shortLabel: "Tasks",
    icon: "checkbox-outline",
    color: "#34D399",
    bg: "rgba(5, 150, 105, 0.18)",
    desc: "Extracts checkable action items with progress tracking and strike-through.",
  },
  {
    id: "meeting",
    label: "Meeting Notes",
    shortLabel: "Meeting",
    icon: "people-outline",
    color: "#FBBF24",
    bg: "rgba(217, 119, 6, 0.18)",
    desc: "Structures recap into key discussion points, decisions, and deliverables.",
  },
  {
    id: "learning",
    label: "Study & Concepts",
    shortLabel: "Learn",
    icon: "bulb-outline",
    color: "#A78BFA",
    bg: "rgba(124, 58, 237, 0.18)",
    desc: "Extracts core takeaways, definitions, and knowledge breakdown bullets.",
  },
];

export interface ModePickerModalProps {
  readonly visible: boolean;
  readonly currentMode: SessionMode;
  readonly title?: string;
  readonly subtitle?: string;
  readonly onClose: () => void;
  readonly onSelect: (mode: SessionMode) => void;
}

export default function ModePickerModal({
  visible,
  currentMode,
  title = "Select AI Session Mode",
  subtitle = "Choose how My Voice processes and structures your thoughts",
  onClose,
  onSelect,
}: ModePickerModalProps) {
  function handleSelect(mode: SessionMode) {
    Haptics.selectionAsync();
    onSelect(mode);
    onClose();
  }

  return (
    <Modal
      animationType="fade"
      transparent
      visible={visible}
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <Ionicons name="sparkles" size={17} color={colors.accent} />
              <Text style={styles.title}>{title}</Text>
            </View>
            <Pressable onPress={onClose} hitSlop={8} accessibilityLabel="Close mode selector">
              <Ionicons name="close" size={20} color={colors.textSecondary} />
            </Pressable>
          </View>

          <Text style={styles.subtitle}>{subtitle}</Text>

          <View style={styles.optionsList}>
            {SESSION_MODES.map((item) => {
              const isSelected = item.id === currentMode;

              return (
                <Pressable
                  key={item.id}
                  style={[
                    styles.optionRow,
                    isSelected && {
                      borderColor: item.color,
                      backgroundColor: item.bg,
                    },
                  ]}
                  onPress={() => handleSelect(item.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.label} mode`}
                >
                  <View style={[styles.optionIconBox, { backgroundColor: item.bg }]}>
                    <Ionicons name={item.icon} size={20} color={item.color} />
                  </View>

                  <View style={styles.optionContent}>
                    <View style={styles.optionLabelRow}>
                      <Text
                        style={[
                          styles.optionLabel,
                          isSelected && { color: item.color, fontWeight: "700" },
                        ]}
                      >
                        {item.label}
                      </Text>
                      {isSelected && (
                        <View style={[styles.activePill, { backgroundColor: item.color }]}>
                          <Ionicons name="checkmark" size={12} color="#FFFFFF" />
                          <Text style={styles.activePillText}>Active</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.optionDesc}>{item.desc}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.72)",
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
  },
  modalCard: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 18,
    elevation: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.xs,
  },
  headerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 16,
    color: colors.textPrimary,
  },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: spacing.md,
    lineHeight: 17,
  },
  optionsList: {
    gap: spacing.sm,
  },
  optionRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: spacing.sm,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    gap: spacing.sm,
  },
  optionIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  optionContent: {
    flex: 1,
  },
  optionLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  optionLabel: {
    fontFamily: fonts.display,
    fontSize: 14,
    color: colors.textPrimary,
  },
  optionDesc: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.textTertiary,
    lineHeight: 15,
  },
  activePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  activePillText: {
    fontFamily: fonts.mono,
    fontSize: 10,
    color: "#FFFFFF",
    fontWeight: "700",
  },
});
