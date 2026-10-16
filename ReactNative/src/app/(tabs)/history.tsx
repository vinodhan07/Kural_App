import { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  Share,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";

import {
  deleteNote,
  listNotes,
  saveNote,
  updateNoteCategory,
  updateNote,
  VoiceNote,
} from "@/services/noteStorage";
import { DEFAULT_CATEGORY, NoteCategory } from "@/constants/categories";
import { colors, fonts, radii, spacing } from "@/theme";
import { AnimatedNoteCard } from "@/components/AnimatedNoteCard";
import CategoryFilterBar, { CategoryFilterSelection } from "@/components/CategoryFilterBar";
import CategoryPickerModal from "@/components/CategoryPickerModal";
import { ManualNoteModal } from "@/components/ManualNoteModal";

export default function NotesHistoryScreen() {
  const [notes, setNotes] = useState<VoiceNote[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilterSelection>("All");
  const [activePlayingNoteId, setActivePlayingNoteId] = useState<number | null>(null);
  const [categoryPickerNote, setCategoryPickerNote] = useState<VoiceNote | null>(null);
  const [manualModalVisible, setManualModalVisible] = useState(false);
  const [noteToEdit, setNoteToEdit] = useState<VoiceNote | null>(null);

  const refreshNotes = useCallback(async () => {
    const stored = await listNotes();
    setNotes(stored);
  }, []);

  useFocusEffect(
    useCallback(() => {
      refreshNotes();
    }, [refreshNotes])
  );

  const categoryCounts = useMemo(() => {
    const map: Partial<Record<CategoryFilterSelection, number>> = { All: notes.length };
    for (const note of notes) {
      map[note.category] = (map[note.category] ?? 0) + 1;
    }
    return map;
  }, [notes]);

  const filteredNotes = useMemo(() => {
    return notes.filter((n) => {
      return selectedCategory === "All" || n.category === selectedCategory;
    });
  }, [notes, selectedCategory]);

  async function copyNote(text: string) {
    await Clipboard.setStringAsync(text);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }

  async function shareNote(text: string) {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      await Share.share({
        message: text,
        title: "Voice Note",
      });
    } catch (error) {
      console.warn("Share failed:", error);
    }
  }

  async function removeNote(id: number) {
    if (activePlayingNoteId === id) {
      setActivePlayingNoteId(null);
    }
    await deleteNote(id);
    setNotes((prev) => prev.filter((note) => note.id !== id));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }

  async function handleAssignCategory(category: NoteCategory) {
    if (!categoryPickerNote) return;
    const noteId = categoryPickerNote.id;
    await updateNoteCategory(noteId, category);
    setNotes((prev) =>
      prev.map((n) => (n.id === noteId ? { ...n, category } : n))
    );
    setCategoryPickerNote(null);
  }

  async function handleSaveManualNote(text: string, category: NoteCategory, id?: number) {
    if (id !== undefined) {
      await updateNote(id, { text, category });
      setNotes((prev) =>
        prev.map((n) => (n.id === id ? { ...n, text, category } : n))
      );
    } else {
      const newNote = await saveNote({
        text,
        category,
        durationMs: 0,
        expansionsApplied: 0,
      });
      setNotes((prev) => [newNote, ...prev]);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.eyebrow}>MY VOICE</Text>
            <Text style={styles.title}>Notes</Text>
          </View>
          <Pressable
            style={styles.addNoteBtn}
            onPress={() => {
              setNoteToEdit(null);
              setManualModalVisible(true);
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Add new note"
          >
            <Ionicons name="add" size={20} color={colors.accent} />
            <Text style={styles.addNoteBtnText}>New Note</Text>
          </Pressable>
        </View>
      </View>

      {/* Category Filter Pills (No search box) */}
      <CategoryFilterBar
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        counts={categoryCounts}
      />

      {/* Notes List */}
      <FlatList
        style={styles.list}
        contentContainerStyle={styles.listContent}
        data={filteredNotes}
        keyExtractor={(item) => String(item.id)}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="document-text-outline" size={36} color={colors.textTertiary} />
            <Text style={styles.emptyText}>
              {selectedCategory !== "All"
                ? `No notes in "${selectedCategory}" yet.`
                : "Your notes will appear here once recorded or created."}
            </Text>
          </View>
        }
        renderItem={({ item, index }) => (
          <AnimatedNoteCard
            note={item}
            index={index}
            isPlaying={activePlayingNoteId === item.id}
            onPlay={() => setActivePlayingNoteId(item.id)}
            onPause={() => {
              if (activePlayingNoteId === item.id) {
                setActivePlayingNoteId(null);
              }
            }}
            onCategoryPress={() => setCategoryPickerNote(item)}
            onEdit={() => {
              setNoteToEdit(item);
              setManualModalVisible(true);
            }}
            onShare={() => shareNote(item.text)}
            onCopy={() => copyNote(item.text)}
            onDelete={() => removeNote(item.id)}
          />
        )}
      />

      {/* Category Reassignment Modal */}
      <CategoryPickerModal
        visible={categoryPickerNote !== null}
        currentCategory={categoryPickerNote?.category ?? DEFAULT_CATEGORY}
        onClose={() => setCategoryPickerNote(null)}
        onSelect={handleAssignCategory}
      />

      {/* Manual Quick Note & Text Edit Modal */}
      <ManualNoteModal
        visible={manualModalVisible}
        editingNote={noteToEdit}
        onClose={() => {
          setManualModalVisible(false);
          setNoteToEdit(null);
        }}
        onSave={handleSaveManualNote}
      />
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
    marginBottom: spacing.xs,
  },
  addNoteBtn: {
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
  addNoteBtnText: {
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
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 60,
    gap: spacing.sm,
  },
  emptyText: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textTertiary,
    textAlign: "center",
    lineHeight: 20,
    paddingHorizontal: spacing.lg,
  },
});
