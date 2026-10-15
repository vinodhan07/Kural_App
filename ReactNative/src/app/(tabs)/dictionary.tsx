import { useEffect, useMemo, useState } from "react";
import { View, Text, TextInput, FlatList, Pressable, StyleSheet, Modal, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeInDown, LinearTransition, ZoomIn } from "react-native-reanimated";

import { addWord, deleteWord, DictionaryWord, listWords } from "@/services/dictionaryStorage";
import { colors, fonts, radii, spacing } from "@/theme";

export default function Dictionary() {
  const [words, setWords] = useState<DictionaryWord[]>([]);
  const [search, setSearch] = useState("");
  const [modalVisible, setModalVisible] = useState(false);
  const [newWord, setNewWord] = useState("");

  useEffect(() => {
    listWords().then(setWords);
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return words;
    return words.filter((w) => w.word.toLowerCase().includes(q));
  }, [words, search]);

  async function handleAdd() {
    const trimmed = newWord.trim();
    if (!trimmed) return;
    try {
      const word = await addWord(trimmed);
      setWords((prev) => [word, ...prev.filter((w) => w.word !== word.word)]);
      setNewWord("");
      setModalVisible(false);
    } catch (error) {
      Alert.alert("Couldn't add word", error instanceof Error ? error.message : String(error));
    }
  }

  async function handleDelete(id: number) {
    await deleteWord(id);
    setWords((prev) => prev.filter((w) => w.id !== id));
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>VOCABULARY</Text>
        <Text style={styles.title}>Dictionary</Text>
        <Text style={styles.subtitle}>Names and jargon spoken correctly during transcription</Text>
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
            No words yet. Add names, acronyms, or jargon to improve recognition.
          </Text>
        }
        renderItem={({ item, index }) => (
          <Animated.View
            entering={FadeInDown.duration(280).delay(Math.min(index, 6) * 30)}
            layout={LinearTransition.duration(200)}
            style={styles.row}
          >
            <Text style={styles.rowText}>{item.word}</Text>
            <Pressable onPress={() => handleDelete(item.id)} hitSlop={10}>
              <Ionicons name="trash-outline" size={18} color={colors.danger} />
            </Pressable>
          </Animated.View>
        )}
      />

      <Pressable style={styles.fab} onPress={() => setModalVisible(true)}>
        <Ionicons name="add" size={28} color={colors.bg} />
      </Pressable>

      <Modal visible={modalVisible} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <Animated.View entering={ZoomIn.duration(220)} style={styles.modalCard}>
            <Text style={styles.modalTitle}>Add a word</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Enter a word"
              placeholderTextColor={colors.textTertiary}
              value={newWord}
              onChangeText={setNewWord}
              autoFocus
            />
            <View style={styles.modalActions}>
              <Pressable
                style={styles.modalButton}
                onPress={() => {
                  setModalVisible(false);
                  setNewWord("");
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
    gap: spacing.sm,
  },
  placeholderText: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textTertiary,
    textAlign: "center",
    marginTop: 40,
    lineHeight: 20,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowText: {
    fontFamily: fonts.bodyMedium,
    color: colors.textPrimary,
    fontSize: 15,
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
  modalInput: {
    backgroundColor: colors.bg,
    borderRadius: radii.sm,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.body,
    color: colors.textPrimary,
    fontSize: 15,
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
