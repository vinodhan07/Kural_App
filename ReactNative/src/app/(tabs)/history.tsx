import { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  Pressable,
  Share,
  Alert,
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
  toggleActionItem,
  VoiceNote,
} from "@/services/noteStorage";
import { transformNoteMode, SessionMode } from "@/services/transcriptionService";
import { DEFAULT_CATEGORY, NoteCategory } from "@/constants/categories";
import { colors, fonts, radii, spacing } from "@/theme";
import { AnimatedNoteCard } from "@/components/AnimatedNoteCard";
import CategoryFilterBar, { CategoryFilterSelection } from "@/components/CategoryFilterBar";
import CategoryPickerModal from "@/components/CategoryPickerModal";
import ModePickerModal from "@/components/ModePickerModal";
import { ManualNoteModal } from "@/components/ManualNoteModal";
import { VoiceNoteModal } from "@/components/VoiceNoteModal";

const MODES_LIST: { id: SessionMode; label: string; icon: keyof typeof Ionicons.glyphMap; color: string }[] = [
  { id: "action", label: "Tasks", icon: "checkbox-outline", color: "#059669" },
  { id: "quick_clean", label: "Clean", icon: "sparkles", color: "#0284C7" },
  { id: "meeting", label: "Meeting", icon: "people-outline", color: "#D97706" },
  { id: "learning", label: "Learn", icon: "bulb-outline", color: "#7C3AED" },
];

export default function NotesHistoryScreen() {
  const [notes, setNotes] = useState<VoiceNote[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilterSelection>("All");
  const [selectedMode, setSelectedMode] = useState<"All" | SessionMode>("All");
  const [categoryPickerNote, setCategoryPickerNote] = useState<VoiceNote | null>(null);
  const [modePickerNote, setModePickerNote] = useState<VoiceNote | null>(null);
  const [manualModalVisible, setManualModalVisible] = useState(false);
  const [voiceModalVisible, setVoiceModalVisible] = useState(false);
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
      const matchCat = selectedCategory === "All" || n.category === selectedCategory;
      const matchMode = selectedMode === "All" || n.mode === selectedMode;
      return matchCat && matchMode;
    });
  }, [notes, selectedCategory, selectedMode]);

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
    await deleteNote(id);
    setNotes((prev) => prev.filter((note) => note.id !== id));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }

  async function handleToggleActionItem(noteId: number, itemId: string) {
    const updated = await toggleActionItem(noteId, itemId);
    if (updated) {
      setNotes((prev) => prev.map((n) => (n.id === noteId ? updated : n)));
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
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

  async function handleTransformNote(targetMode: SessionMode) {
    if (!modePickerNote) return;
    if (modePickerNote.mode === targetMode) {
      setModePickerNote(null);
      return;
    }

    const noteToTransform = modePickerNote;
    setModePickerNote(null);

    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const transformed = await transformNoteMode(noteToTransform.text, targetMode);

      const newActionItems = (transformed.actionItems ?? []).map((item, idx) => ({
        id: `act_${Date.now()}_${idx}`,
        text: item,
        completed: false,
      }));

      await updateNote(noteToTransform.id, {
        text: transformed.cleanedText || noteToTransform.text,
        category: transformed.category || noteToTransform.category,
        mode: transformed.mode,
        summary: transformed.summary || null,
        actionItems: newActionItems,
        keyPoints: transformed.keyPoints ?? [],
      });

      setNotes((prev) =>
        prev.map((n) =>
          n.id === noteToTransform.id
            ? {
                ...n,
                text: transformed.cleanedText || n.text,
                category: transformed.category || n.category,
                mode: transformed.mode,
                summary: transformed.summary || null,
                actionItems: newActionItems,
                keyPoints: transformed.keyPoints ?? [],
              }
            : n
        )
      );

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      console.error("Transform error:", err);
      Alert.alert(
        "Mode Transform Failed",
        err instanceof Error ? err.message : "Unable to transform note at this time."
      );
    }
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
          <View style={styles.headerActions}>
            <Pressable
              style={styles.voiceNoteBtn}
              onPress={() => setVoiceModalVisible(true)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Record voice note"
            >
              <Ionicons name="mic" size={15} color="#FFFFFF" />
              <Text style={styles.voiceNoteBtnText}>Voice</Text>
            </Pressable>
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
              <Ionicons name="add" size={18} color={colors.accent} />
              <Text style={styles.addNoteBtnText}>+ Note</Text>
            </Pressable>
          </View>
        </View>
      </View>

      {/* Category Filter Pills (No search box) */}
      <CategoryFilterBar
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        counts={categoryCounts}
      />

      {/* Mode Structure Filter Bar (VibeMove Styled) */}
      <View style={styles.modeFilterContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.modeFilterScroll}
        >
          <Pressable
            style={[
              styles.modeFilterChip,
              selectedMode === "All" && styles.modeFilterChipActive,
            ]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setSelectedMode("All");
            }}
          >
            <Text
              style={[
                styles.modeFilterChipText,
                selectedMode === "All" && styles.modeFilterChipTextActive,
              ]}
            >
              All Modes
            </Text>
          </Pressable>

          {MODES_LIST.map((m) => {
            const isActive = selectedMode === m.id;
            return (
              <Pressable
                key={m.id}
                style={[
                  styles.modeFilterChip,
                  isActive && {
                    backgroundColor: m.color,
                    borderColor: m.color,
                  },
                ]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setSelectedMode(isActive ? "All" : m.id);
                }}
              >
                <Ionicons
                  name={m.icon}
                  size={12}
                  color={isActive ? "#FFFFFF" : m.color}
                />
                <Text
                  style={[
                    styles.modeFilterChipText,
                    isActive && styles.modeFilterChipTextActive,
                  ]}
                >
                  {m.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Notes List */}
      <FlatList
        style={styles.list}
        contentContainerStyle={styles.listContent}
        data={filteredNotes}
        keyExtractor={(item) => String(item.id)}
        ListEmptyComponent={
          selectedCategory === "All" ? (
            <View style={styles.consoleCard}>
              <View style={styles.consoleBadge}>
                <Ionicons name="terminal-outline" size={12} color={colors.accent} />
                <Text style={styles.consoleBadgeText}>NOTES CONSOLE</Text>
              </View>
              <Text style={styles.consoleTitle}>Create a note based on your console</Text>
              <Text style={styles.consoleSubtitle}>
                Dictate tasks, work items, and structured notes using your voice, or type them directly.
              </Text>
              <View style={styles.consoleActionsRow}>
                <Pressable
                  style={styles.consoleVoiceBtn}
                  onPress={() => setVoiceModalVisible(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Create note with voice"
                >
                  <Ionicons name="mic" size={17} color="#FFFFFF" />
                  <Text style={styles.consoleVoiceBtnText}>Voice Dictate</Text>
                </Pressable>
                <Pressable
                  style={styles.consoleTypeBtn}
                  onPress={() => {
                    setNoteToEdit(null);
                    setManualModalVisible(true);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Type a note manually"
                >
                  <Ionicons name="create-outline" size={17} color={colors.textPrimary} />
                  <Text style={styles.consoleTypeBtnText}>Type Note</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.emptyContainer}>
              <Ionicons name="document-text-outline" size={36} color={colors.textTertiary} />
              <Text style={styles.emptyText}>
                {`No notes in "${selectedCategory}" yet.`}
              </Text>
              <Pressable
                style={styles.resetFilterBtn}
                onPress={() => setSelectedCategory("All")}
                hitSlop={6}
              >
                <Text style={styles.resetFilterText}>Show all notes</Text>
              </Pressable>
            </View>
          )
        }
        renderItem={({ item, index }) => (
          <AnimatedNoteCard
            note={item}
            index={index}
            showPlayback={false}
            showChecklist={true}
            onCategoryPress={() => setCategoryPickerNote(item)}
            onModePress={() => setModePickerNote(item)}
            onEdit={() => {
              setNoteToEdit(item);
              setManualModalVisible(true);
            }}
            onShare={() => shareNote(item.text)}
            onCopy={() => copyNote(item.text)}
            onDelete={() => removeNote(item.id)}
            onToggleActionItem={(itemId) => handleToggleActionItem(item.id, itemId)}
          />
        )}
      />

      {/* Voice Note Creation Modal */}
      <VoiceNoteModal
        visible={voiceModalVisible}
        onClose={() => setVoiceModalVisible(false)}
        onNoteCreated={(newNote) => {
          setNotes((prev) => [newNote, ...prev]);
        }}
      />

      {/* Category Reassignment Modal */}
      <CategoryPickerModal
        visible={categoryPickerNote !== null}
        currentCategory={categoryPickerNote?.category ?? DEFAULT_CATEGORY}
        onClose={() => setCategoryPickerNote(null)}
        onSelect={handleAssignCategory}
      />

      {/* Post-Transcription Mode Transform Modal */}
      {modePickerNote && (
        <ModePickerModal
          visible={modePickerNote !== null}
          currentMode={modePickerNote.mode}
          title="Transform Note Mode"
          subtitle="Re-structure this note's content into tasks, meeting recap, or study concepts"
          onClose={() => setModePickerNote(null)}
          onSelect={handleTransformNote}
        />
      )}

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
    paddingHorizontal: 20,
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
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  voiceNoteBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.heroGreen,
    borderRadius: radii.pill,
    paddingVertical: 7,
    paddingHorizontal: 12,
    gap: 4,
    shadowColor: colors.heroGreen,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  voiceNoteBtnText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: "#FFFFFF",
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
    paddingHorizontal: 20,
  },
  listContent: {
    paddingBottom: 110,
  },
  consoleCard: {
    marginTop: 40,
    marginHorizontal: 4,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
  },
  consoleBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: colors.accent + "14",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    marginBottom: spacing.md,
  },
  consoleBadgeText: {
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 1.5,
    color: colors.accent,
    fontWeight: "600",
  },
  consoleTitle: {
    fontFamily: fonts.display,
    fontSize: 20,
    color: colors.textPrimary,
    textAlign: "center",
    marginBottom: spacing.xs,
  },
  consoleSubtitle: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: 19,
    marginBottom: spacing.lg,
    maxWidth: 300,
  },
  consoleActionsRow: {
    flexDirection: "row",
    gap: 12,
    width: "100%",
  },
  consoleVoiceBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: colors.heroGreen,
    borderRadius: radii.pill,
    paddingVertical: 12,
    shadowColor: colors.heroGreen,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  consoleVoiceBtnText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: "#FFFFFF",
  },
  consoleTypeBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 12,
  },
  consoleTypeBtnText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.textPrimary,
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
  resetFilterBtn: {
    marginTop: spacing.xs,
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  resetFilterText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: colors.accent,
  },
  modeFilterContainer: {
    marginBottom: spacing.xs,
  },
  modeFilterScroll: {
    paddingHorizontal: 20,
    gap: 8,
    paddingVertical: 4,
  },
  modeFilterChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
  },
  modeFilterChipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  modeFilterChipText: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textSecondary,
  },
  modeFilterChipTextActive: {
    fontFamily: fonts.bodyMedium,
    color: "#FFFFFF",
  },
});
