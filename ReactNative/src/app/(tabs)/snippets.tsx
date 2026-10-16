import { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  Pressable,
  StyleSheet,
  Modal,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";

import { addSnippet, deleteSnippet, listSnippets, Snippet } from "@/services/snippetStorage";
import { formatRelativeDate } from "@/utils/dateFormatter";
import { colors, fonts, radii, spacing } from "@/theme";

export default function SnippetsScreen() {
  const [snippets, setSnippets] = useState<Snippet[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [trigger, setTrigger] = useState("");
  const [expansion, setExpansion] = useState("");
  const [copiedId, setCopiedId] = useState<number | null>(null);

  useEffect(() => {
    listSnippets().then(setSnippets);
  }, []);

  async function handleAdd() {
    const t = trigger.trim();
    const e = expansion.trim();
    if (!t || !e) return;
    try {
      const snippet = await addSnippet(t, e);
      setSnippets((prev) => [snippet, ...prev.filter((s) => s.trigger !== snippet.trigger)]);
      setTrigger("");
      setExpansion("");
      setModalVisible(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      Alert.alert("Couldn't add snippet", error instanceof Error ? error.message : String(error));
    }
  }

  async function handleDelete(id: number) {
    await deleteSnippet(id);
    setSnippets((prev) => prev.filter((s) => s.id !== id));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }

  async function handleQuickCopy(item: Snippet) {
    await Clipboard.setStringAsync(item.expansion);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCopiedId(item.id);
    setTimeout(() => {
      setCopiedId((curr) => (curr === item.id ? null : curr));
    }, 1800);
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.eyebrow}>QUICK EXPANSIONS</Text>
            <Text style={styles.title}>Snippets</Text>
          </View>
          <Pressable
            style={styles.addSnippetBtn}
            onPress={() => setModalVisible(true)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Add new snippet"
          >
            <Ionicons name="add" size={18} color={colors.accent} />
            <Text style={styles.addSnippetBtnText}>New Snippet</Text>
          </Pressable>
        </View>
        <Text style={styles.subtitle}>
          Tap any snippet to copy it to clipboard instantly, or speak the trigger word to expand
        </Text>
      </View>

      <FlatList
        style={styles.list}
        contentContainerStyle={styles.listContent}
        data={snippets}
        keyExtractor={(item) => String(item.id)}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="flash-outline" size={36} color={colors.textTertiary} />
            <Text style={styles.placeholderText}>
              No snippets yet. Tap &quot;+ New Snippet&quot; to add your first trigger phrase.
            </Text>
          </View>
        }
        renderItem={({ item, index }) => {
          const isCopied = copiedId === item.id;
          return (
            <Animated.View
              entering={FadeInDown.duration(280).delay(Math.min(index, 6) * 30)}
              style={styles.card}
            >
              <Pressable
                onPress={() => handleQuickCopy(item)}
                style={({ pressed }) => [
                  styles.cardPressable,
                  pressed && { opacity: 0.88 },
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Snippet trigger: ${item.trigger}. Tap to copy text.`}
              >
                <View style={styles.cardHeader}>
                  <View style={styles.triggerBadge}>
                    <Ionicons name="flash" size={12} color={colors.accent} style={{ marginRight: 4 }} />
                    <Text style={styles.cardTrigger}>{item.trigger}</Text>
                  </View>

                  <View style={styles.cardRightActions}>
                    {isCopied ? (
                      <View style={styles.copiedBadge}>
                        <Ionicons name="checkmark" size={12} color="#FFFFFF" />
                        <Text style={styles.copiedText}>Copied!</Text>
                      </View>
                    ) : (
                      <View style={styles.copyPill}>
                        <Ionicons name="copy-outline" size={12} color={colors.textSecondary} />
                        <Text style={styles.copyPillText}>Tap to copy</Text>
                      </View>
                    )}

                    <Pressable
                      onPress={() => handleDelete(item.id)}
                      hitSlop={10}
                      style={styles.deleteBtn}
                      accessibilityRole="button"
                      accessibilityLabel="Delete snippet"
                    >
                      <Ionicons name="trash-outline" size={16} color={colors.danger} />
                    </Pressable>
                  </View>
                </View>

                <Text style={styles.cardExpansion} numberOfLines={3}>
                  {item.expansion}
                </Text>

                <View style={styles.snippetDateRow}>
                  <Text style={styles.snippetDateText}>
                    Added {formatRelativeDate(item.createdAt)}
                  </Text>
                </View>
              </Pressable>
            </Animated.View>
          );
        }}
      />

      <Modal visible={modalVisible} transparent animationType="fade" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <Animated.View entering={ZoomIn.duration(220)} style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add a snippet</Text>
              <Pressable onPress={() => setModalVisible(false)} hitSlop={8}>
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </Pressable>
            </View>

            <Text style={styles.modalLabel}>Trigger phrase</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g. my email"
              placeholderTextColor={colors.textTertiary}
              value={trigger}
              onChangeText={setTrigger}
              autoFocus
            />

            <Text style={[styles.modalLabel, { marginTop: 12 }]}>Expanded text</Text>
            <TextInput
              style={[styles.modalInput, styles.modalInputMultiline]}
              placeholder="e.g. user@example.com"
              placeholderTextColor={colors.textTertiary}
              value={expansion}
              onChangeText={setExpansion}
              multiline
              textAlignVertical="top"
            />

            <View style={styles.modalActions}>
              <Pressable style={styles.modalBtnCancel} onPress={() => setModalVisible(false)}>
                <Text style={styles.modalBtnTextCancel}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[
                  styles.modalBtnSave,
                  (!trigger.trim() || !expansion.trim()) && styles.modalBtnDisabled,
                ]}
                onPress={handleAdd}
                disabled={!trigger.trim() || !expansion.trim()}
              >
                <Text style={styles.modalBtnTextSave}>Save Snippet</Text>
              </Pressable>
            </View>
          </Animated.View>
        </View>
      </Modal>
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
    paddingBottom: spacing.xs,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  eyebrow: {
    fontFamily: fonts.mono,
    fontSize: 11,
    letterSpacing: 2,
    color: colors.accent,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 28,
    color: colors.textPrimary,
    marginTop: 2,
  },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 4,
    marginBottom: spacing.xs,
    lineHeight: 18,
  },
  addSnippetBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 6,
    paddingHorizontal: 12,
    gap: 4,
  },
  addSnippetBtnText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: colors.textPrimary,
  },
  list: {
    flex: 1,
    marginTop: spacing.xs,
    marginHorizontal: spacing.lg,
  },
  listContent: {
    paddingBottom: spacing.xl,
    gap: spacing.sm,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
  },
  cardPressable: {
    padding: spacing.md,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.xs + 2,
  },
  triggerBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceRaised,
    paddingVertical: 3,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTrigger: {
    fontFamily: fonts.mono,
    fontSize: 12,
    color: colors.textPrimary,
  },
  cardRightActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  copyPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceRaised,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: radii.pill,
    gap: 4,
  },
  copyPillText: {
    fontFamily: fonts.mono,
    fontSize: 10,
    color: colors.textSecondary,
  },
  copiedBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.accent,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: radii.pill,
    gap: 4,
  },
  copiedText: {
    fontFamily: fonts.mono,
    fontSize: 10,
    color: "#FFFFFF",
    fontWeight: "bold",
  },
  deleteBtn: {
    padding: 2,
  },
  cardExpansion: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
    marginTop: 4,
  },
  snippetDateRow: {
    marginTop: spacing.xs + 2,
    flexDirection: "row",
    alignItems: "center",
  },
  snippetDateText: {
    fontFamily: fonts.mono,
    fontSize: 10,
    color: colors.textTertiary,
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 60,
    gap: spacing.sm,
  },
  placeholderText: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textTertiary,
    textAlign: "center",
    lineHeight: 20,
    paddingHorizontal: spacing.lg,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "center",
    padding: spacing.lg,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
  },
  modalTitle: {
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.textPrimary,
  },
  modalLabel: {
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 1,
    color: colors.textTertiary,
    marginBottom: 6,
  },
  modalInput: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.textPrimary,
    fontFamily: fonts.body,
    fontSize: 14,
    padding: spacing.sm + 2,
  },
  modalInputMultiline: {
    minHeight: 80,
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  modalBtnCancel: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: radii.md,
  },
  modalBtnTextCancel: {
    fontFamily: fonts.bodyMedium,
    color: colors.textSecondary,
    fontSize: 13,
  },
  modalBtnSave: {
    backgroundColor: colors.accent,
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: radii.md,
  },
  modalBtnDisabled: {
    opacity: 0.5,
  },
  modalBtnTextSave: {
    fontFamily: fonts.bodyMedium,
    color: "#FFFFFF",
    fontSize: 13,
  },
});
