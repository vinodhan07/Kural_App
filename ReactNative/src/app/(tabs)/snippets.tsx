import { useEffect, useMemo, useState } from "react";
import { View, Text, TextInput, FlatList, Pressable, StyleSheet, Modal, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeInDown, LinearTransition, ZoomIn } from "react-native-reanimated";

import { addSnippet, deleteSnippet, listSnippets, Snippet } from "@/services/snippetStorage";
import { colors, fonts, radii, spacing } from "@/theme";

export default function Snippets() {
  const [snippets, setSnippets] = useState<Snippet[]>([]);
  const [search, setSearch] = useState("");
  const [modalVisible, setModalVisible] = useState(false);
  const [trigger, setTrigger] = useState("");
  const [expansion, setExpansion] = useState("");

  useEffect(() => {
    listSnippets().then(setSnippets);
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return snippets;
    return snippets.filter(
      (s) => s.trigger.toLowerCase().includes(q) || s.expansion.toLowerCase().includes(q)
    );
  }, [snippets, search]);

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
    } catch (error) {
      Alert.alert("Couldn't add snippet", error instanceof Error ? error.message : String(error));
    }
  }

  async function handleDelete(id: number) {
    await deleteSnippet(id);
    setSnippets((prev) => prev.filter((s) => s.id !== id));
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>EXPANSIONS</Text>
        <Text style={styles.title}>Snippets</Text>
        <Text style={styles.subtitle}>Say a trigger word, get the full phrase expanded</Text>
      </View>

      <View style={styles.searchRow}>
        <Ionicons name="search" size={16} color={colors.textTertiary} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search"
          placeholderTextColor={colors.textTertiary}
          value={search}
          onChangeText={setSearch}
        />
      </View>

      <FlatList
        style={styles.list}
        contentContainerStyle={styles.listContent}
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        ListEmptyComponent={
          <Text style={styles.placeholderText}>
            No snippets yet. Add a trigger word and the text it should expand to.
          </Text>
        }
        renderItem={({ item, index }) => (
          <Animated.View
            entering={FadeInDown.duration(280).delay(Math.min(index, 6) * 30)}
            layout={LinearTransition.duration(200)}
            style={styles.card}
          >
            <View style={styles.cardHeader}>
              <Text style={styles.cardTrigger}>{item.trigger}</Text>
              <Pressable onPress={() => handleDelete(item.id)} hitSlop={10}>
                <Ionicons name="trash-outline" size={18} color={colors.danger} />
              </Pressable>
            </View>
            <Text style={styles.cardExpansion} numberOfLines={2}>
              {item.expansion}
            </Text>
          </Animated.View>
        )}
      />

      <Pressable style={styles.fab} onPress={() => setModalVisible(true)}>
        <Ionicons name="add" size={28} color={colors.bg} />
      </Pressable>

      <Modal visible={modalVisible} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <Animated.View entering={ZoomIn.duration(220)} style={styles.modalCard}>
            <Text style={styles.modalTitle}>Add a snippet</Text>
            <Text style={styles.modalLabel}>Trigger</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g. my email"
              placeholderTextColor={colors.textTertiary}
              value={trigger}
              onChangeText={setTrigger}
              autoFocus
            />
            <Text style={[styles.modalLabel, { marginTop: 12 }]}>Expansion</Text>
            <TextInput
              style={[styles.modalInput, styles.modalInputMultiline]}
              placeholder="e.g. vinovb21@gmail.com"
              placeholderTextColor={colors.textTertiary}
              value={expansion}
              onChangeText={setExpansion}
              multiline
            />
            <View style={styles.modalActions}>
              <Pressable
                style={styles.modalButton}
                onPress={() => {
                  setModalVisible(false);
                  setTrigger("");
                  setExpansion("");
                }}
              >
                <Text style={styles.modalButtonTextSecondary}>Cancel</Text>
              </Pressable>
              <Pressable style={[styles.modalButton, styles.modalButtonPrimary]} onPress={handleAdd}>
                <Text style={styles.modalButtonText}>Save</Text>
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
  },
  eyebrow: {
    fontFamily: fonts.mono,
    fontSize: 11,
    letterSpacing: 2,
    color: colors.accent,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 24,
    color: colors.textPrimary,
    marginTop: 2,
  },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 4,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: {
    flex: 1,
    fontFamily: fonts.body,
    color: colors.textPrimary,
    fontSize: 14,
    padding: 0,
  },
  list: {
    flex: 1,
    marginTop: spacing.sm + 4,
    marginHorizontal: spacing.lg,
  },
  listContent: {
    paddingBottom: 100,
    gap: spacing.sm + 2,
  },
  placeholderText: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textTertiary,
    textAlign: "center",
    marginTop: 40,
    lineHeight: 20,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardTrigger: {
    fontFamily: fonts.bodySemiBold,
    color: colors.textPrimary,
    fontSize: 15,
  },
  cardExpansion: {
    fontFamily: fonts.body,
    color: colors.textSecondary,
    fontSize: 13,
    marginTop: 6,
    lineHeight: 18,
  },
  fab: {
    position: "absolute",
    right: spacing.lg,
    bottom: 28,
    width: 56,
    height: 56,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: colors.accent,
    shadowOpacity: 0.5,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  modalCard: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.lg,
    padding: spacing.lg - 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalTitle: {
    fontFamily: fonts.display,
    color: colors.textPrimary,
    fontSize: 17,
    marginBottom: 14,
  },
  modalLabel: {
    fontFamily: fonts.mono,
    color: colors.textTertiary,
    fontSize: 11,
    letterSpacing: 1,
    marginBottom: 6,
  },
  modalInput: {
    backgroundColor: colors.bg,
    borderRadius: radii.sm,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.body,
    color: colors.textPrimary,
    fontSize: 15,
  },
  modalInputMultiline: {
    minHeight: 70,
    textAlignVertical: "top",
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: spacing.md + 2,
  },
  modalButton: {
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: radii.sm,
  },
  modalButtonPrimary: {
    backgroundColor: colors.accent,
  },
  modalButtonText: {
    fontFamily: fonts.bodySemiBold,
    color: colors.bg,
  },
  modalButtonTextSecondary: {
    fontFamily: fonts.bodySemiBold,
    color: colors.textSecondary,
  },
});
