import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  Share,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, router } from "expo-router";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import {
  useAudioRecorder,
  useAudioRecorderState,
  requestRecordingPermissionsAsync,
} from "expo-audio";

import {
  processVoiceWithRetry,
  transformNoteMode,
  SessionMode,
} from "@/services/transcriptionService";
import { syncNotes } from "@/services/notesSync";
import { consumeGuestCredit, getGuestCreditsRemaining } from "@/services/guestCredits";
import {
  deleteNote,
  listNotes,
  saveNote,
  updateNoteCategory,
  updateNote,
  toggleActionItem,
  VoiceNote,
} from "@/services/noteStorage";
import { persistAudioFile } from "@/services/audioStorage";
import { setRecordingAudioModeAsync } from "@/services/audioMode";
import { DEFAULT_CATEGORY, NoteCategory, CATEGORIES } from "@/constants/categories";
import { listWords, buildVocabularyPrompt } from "@/services/dictionaryStorage";
import { listSnippets, expandText } from "@/services/snippetStorage";
import { computeInsights, Insights } from "@/services/insightsStorage";
import { VOICE_RECORDING_OPTIONS } from "@/constants/recording";
import { colors, fonts, radii, spacing } from "@/theme";
import { FloatingDictationCapsule } from "@/components/FloatingDictationCapsule";
import { HeroMetricsCard } from "@/components/HeroMetricsCard";
import { AnimatedNoteCard } from "@/components/AnimatedNoteCard";
import { ManualNoteModal } from "@/components/ManualNoteModal";
import CategoryPickerModal from "@/components/CategoryPickerModal";
import ModePickerModal from "@/components/ModePickerModal";
import { AppDrawerMenu } from "@/components/AppDrawerMenu";
import { AccountModal } from "@/components/AccountModal";
import { SettingsModal } from "@/components/SettingsModal";
import { FeedbackModal, FeedbackTab } from "@/components/FeedbackModal";
import { useAuth } from "@/context/AuthContext";
import { formatDateGroup } from "@/utils/dateFormatter";

type Status = "idle" | "recording" | "transcribing";

export default function HomeScreen() {
  "use no memo";

  const [status, setStatus] = useState<Status>("idle");
  const [notes, setNotes] = useState<VoiceNote[]>([]);
  const [hasPermission, setHasPermission] = useState(false);
  const [activePlayingNoteId, setActivePlayingNoteId] = useState<number | null>(null);
  const [categoryPickerNote, setCategoryPickerNote] = useState<VoiceNote | null>(null);
  const [modePickerNote, setModePickerNote] = useState<VoiceNote | null>(null);
  const [isTransforming, setIsTransforming] = useState(false);
  const [manualModalVisible, setManualModalVisible] = useState(false);
  const [noteToEdit, setNoteToEdit] = useState<VoiceNote | null>(null);
  const [insights, setInsights] = useState<Insights | null>(null);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [accountModalVisible, setAccountModalVisible] = useState(false);
  const [settingsModalVisible, setSettingsModalVisible] = useState(false);
  const [feedbackVisible, setFeedbackVisible] = useState(false);
  const [feedbackTab, setFeedbackTab] = useState<FeedbackTab>("issue");

  const { isAuthenticated, isGuestMode, user, exitGuestMode, refreshGuestCredits } = useAuth();
  const activeUserId = user?.id ?? (isGuestMode ? "guest" : undefined);

  const recorder = useAudioRecorder(VOICE_RECORDING_OPTIONS);
  const recorderState = useAudioRecorderState(recorder, 100);
  const recordingStartedAt = useRef(0);

  const refreshNotes = useCallback(async () => {
    if (!activeUserId) {
      setNotes([]);
      return;
    }
    const stored = await listNotes({ userId: activeUserId });
    setNotes(stored);

    // Offline-first background sync with Supabase for authenticated users
    if (user?.id) {
      syncNotes(user.id).then(async (outcome) => {
        if (outcome.synced && outcome.pulled > 0) {
          const updated = await listNotes({ userId: user.id });
          setNotes(updated);
        }
      });
    }
  }, [activeUserId, user]);

  const refreshInsights = useCallback(async () => {
    if (!activeUserId) {
      setInsights(null);
      return;
    }
    try {
      const data = await computeInsights(70, activeUserId);
      setInsights(data);
    } catch (e) {
      console.warn("Failed to compute insights:", e);
    }
  }, [activeUserId]);

  useFocusEffect(
    useCallback(() => {
      refreshNotes();
      refreshInsights();
      return () => {
        // Auto-pause playing audio when user leaves Home tab to avoid background bleed
        setActivePlayingNoteId(null);
      };
    }, [refreshNotes, refreshInsights])
  );

  useEffect(() => {
    (async () => {
      const { granted } = await requestRecordingPermissionsAsync();
      setHasPermission(granted);
      await setRecordingAudioModeAsync();
      await refreshNotes();
      await refreshInsights();
    })();
  }, [refreshNotes, refreshInsights, user]);

  async function startRecording() {
    if (!isAuthenticated) {
      const remaining = await getGuestCreditsRemaining();
      if (remaining <= 0) {
        Alert.alert("Free notes used", "Sign in to keep dictating with KURAL.");
        exitGuestMode();
        return;
      }
    }

    if (!hasPermission) {
      const { granted } = await requestRecordingPermissionsAsync();
      setHasPermission(granted);
      if (!granted) {
        Alert.alert(
          "Microphone access needed",
          "Enable microphone access in Settings to use voice dictation."
        );
        return;
      }
    }

    if (activePlayingNoteId !== null) {
      setActivePlayingNoteId(null);
    }
    await setRecordingAudioModeAsync();

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setStatus("recording");
    recordingStartedAt.current = Date.now();

    await recorder.prepareToRecordAsync();
    recorder.record();
  }

  async function cancelRecording() {
    if (status !== "recording") return;
    try {
      await recorder.stop();
    } catch {
      // ignore
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    setStatus("idle");
  }

  async function stopRecording() {
    if (status !== "recording") return;

    const durationMs = recorderState.durationMillis ?? 0;
    await recorder.stop();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const uri = recorder.uri;
    if (!uri) {
      setStatus("idle");
      return;
    }

    setStatus("transcribing");
    try {
      const [words, snippets] = await Promise.all([listWords(), listSnippets()]);
      const vocabularyPrompt = buildVocabularyPrompt(words);
      const agentResult = await processVoiceWithRetry(uri, sessionMode, vocabularyPrompt);
      if (!agentResult) return;
      const { text, count: expansionsApplied } = expandText(agentResult.cleanedText, snippets);

      if (text) {
        const persistedAudioUri = await persistAudioFile(uri);

        const note = await saveNote({
          text,
          durationMs,
          expansionsApplied,
          audioUri: persistedAudioUri,
          category: agentResult.category,
          mode: agentResult.mode ?? sessionMode,
          summary: agentResult.summary ?? null,
          actionItems: agentResult.actionItems ?? [],
          keyPoints: agentResult.keyPoints ?? [],
          userId: activeUserId ?? "guest",
        });

        if (!isAuthenticated) {
          await consumeGuestCredit();
          await refreshGuestCredits();
        }

        setNotes((prev) => [note, ...prev]);
        await refreshInsights();
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Server error. Please try again later.";
      console.warn("Voice note failed:", message);
      Alert.alert("Transcription failed", message);
    } finally {
      setStatus("idle");
    }
  }

  async function handleToggleActionItem(noteId: number, itemId: string) {
    const updated = await toggleActionItem(noteId, itemId);
    if (updated) {
      setNotes((prev) => prev.map((n) => (n.id === noteId ? updated : n)));
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  }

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
    await refreshInsights();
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
    setIsTransforming(true);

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
    } finally {
      setIsTransforming(false);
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
        userId: user?.id,
      });
      setNotes((prev) => [newNote, ...prev]);
    }
    await refreshInsights();
  }

  const isRecording = status === "recording";
  const isTranscribing = status === "transcribing";
  const recordingDurationSeconds = Math.floor((recorderState.durationMillis ?? 0) / 1000);

  const [todayHeader] = useState(() => formatDateGroup(Date.now()));
  const [selectedCategory, setSelectedCategory] = useState<"All" | NoteCategory>("All");
  const [sessionMode] = useState<SessionMode>("quick_clean");

  // Filtered & date-grouped voice notes
  const filteredNotes = useMemo(() => {
    if (selectedCategory === "All") return notes.slice(0, 15);
    return notes.filter((n) => n.category === selectedCategory).slice(0, 15);
  }, [notes, selectedCategory]);

  const groupedNotes = useMemo(() => {
    const groups: { dateLabel: string; items: VoiceNote[] }[] = [];
    const map = new Map<string, VoiceNote[]>();
    for (const note of filteredNotes) {
      const label = formatDateGroup(note.createdAt);
      const bucket = map.get(label);
      if (bucket) {
        bucket.push(note);
      } else {
        const list = [note];
        map.set(label, list);
        groups.push({ dateLabel: label, items: list });
      }
    }
    return groups;
  }, [filteredNotes]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Top App Bar: Menu on Left, குரல் in Center, Empty on Right */}
        <View style={styles.topBar}>
          <Pressable
            hitSlop={8}
            onPress={() => setDrawerVisible(true)}
            accessibilityRole="button"
            accessibilityLabel="Open Menu"
            style={styles.iconBtn}
          >
            <Ionicons name="menu" size={24} color={colors.textPrimary} />
          </Pressable>

          <View style={styles.brandTitleRow}>
            <Image
              source={require("../../../assets/images/icon.png")}
              style={{ width: 28, height: 28, borderRadius: 8 }}
              accessibilityLabel="KURAL Logo"
            />
            <Text style={styles.brandTitle}>KURAL</Text>
          </View>

          {/* Invisible right spacer (no circle/border) */}
          <View style={styles.topBarRightSpacer} />
        </View>

        {/* Swipable Hero Metric Container (Words Spoken, Time Saved, Weeks, WPM) */}
        <HeroMetricsCard
          totalWords={insights?.totalWords ?? 0}
          timeSavedMinutes={Math.max(
            0,
            Math.round(
              (insights?.totalWords ?? 0) / 40 - (insights?.totalSpeakingMs ?? 0) / 60000
            )
          )}
          activeWeeksCount={insights?.activeWeeksCount ?? 0}
          currentStreak={insights?.currentStreak ?? 0}
          wpm={insights?.wpm ?? null}
        />

        {/* Category Filter Chips Bar */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterBar}
        >
          <Pressable
            style={[
              styles.filterChip,
              selectedCategory === "All" && styles.filterChipActive,
            ]}
            onPress={() => setSelectedCategory("All")}
            hitSlop={4}
          >
            <Ionicons
              name="sparkles"
              size={13}
              color={selectedCategory === "All" ? "#FFFFFF" : colors.heroOrange}
            />
            <Text
              style={[
                styles.filterChipText,
                selectedCategory === "All" && styles.filterChipTextActive,
              ]}
            >
              All ({notes.length})
            </Text>
          </Pressable>

          {CATEGORIES.map((cat) => {
            const isActive = selectedCategory === cat.id;
            const catCount = notes.filter((n) => n.category === cat.id).length;
            return (
              <Pressable
                key={cat.id}
                style={[
                  styles.filterChip,
                  isActive && styles.filterChipActive,
                ]}
                onPress={() => setSelectedCategory(cat.id)}
                hitSlop={4}
              >
                <Ionicons
                  name={cat.icon}
                  size={13}
                  color={isActive ? "#FFFFFF" : cat.color}
                />
                <Text
                  style={[
                    styles.filterChipText,
                    isActive && styles.filterChipTextActive,
                  ]}
                >
                  {cat.label} {catCount > 0 ? `(${catCount})` : ""}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Voice Stream Section Header */}
        <View style={styles.streamHeaderRow}>
          <View>
            <View style={styles.streamTitleRow}>
              <View style={styles.liveDot} />
              <Text style={styles.streamTitle}>Voice Stream</Text>
            </View>
            <Text style={styles.streamSubtitle}>Today · {todayHeader}</Text>
          </View>

          <View style={styles.streamHeaderRight}>
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>{filteredNotes.length} notes</Text>
            </View>
            <Pressable
              onPress={() => router.push("/(tabs)/history")}
              hitSlop={8}
              style={styles.viewAllBtn}
            >
              <Text style={styles.viewAllText}>All Notes</Text>
              <Ionicons name="arrow-forward" size={12} color={colors.textSecondary} />
            </Pressable>
          </View>
        </View>

        {/* Notes Stream */}
        <View style={styles.notesContainer}>
          {filteredNotes.length === 0 ? (
            <View style={styles.emptyRecentBox}>
              <Ionicons name="mic-outline" size={34} color={colors.heroGreen} />
              <Text style={styles.emptyRecentTitle}>
                {selectedCategory === "All" ? "Ready to dictate" : `No ${selectedCategory} notes`}
              </Text>
              <Text style={styles.emptyRecentText}>
                {selectedCategory === "All"
                  ? "Tap the microphone below to start speaking freely. Your thoughts will appear right here."
                  : `Tap the microphone to dictate a note and tag it as ${selectedCategory}.`}
              </Text>
              {selectedCategory !== "All" && (
                <Pressable
                  style={styles.resetFilterBtn}
                  onPress={() => setSelectedCategory("All")}
                >
                  <Text style={styles.resetFilterText}>Show all notes</Text>
                </Pressable>
              )}
            </View>
          ) : (
            groupedNotes.map((group) => (
              <View key={group.dateLabel} style={styles.dateGroupSection}>
                <Text style={styles.dateGroupTitle}>{group.dateLabel}</Text>
                {group.items.map((item, index) => (
                  <AnimatedNoteCard
                    key={item.id}
                    note={item}
                    index={index}
                    showChecklist={false}
                    isPlaying={activePlayingNoteId === item.id}
                    onPlay={() => setActivePlayingNoteId(item.id)}
                    onPause={() => {
                      if (activePlayingNoteId === item.id) {
                        setActivePlayingNoteId(null);
                      }
                    }}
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
                ))}
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* Floating Dictation Capsule (Clean Centered Voice Capsule) */}
      <FloatingDictationCapsule
        isRecording={isRecording}
        isTranscribing={isTranscribing || isTransforming}
        recordingDurationSeconds={recordingDurationSeconds}
        sessionMode="quick_clean"
        onStartRecording={startRecording}
        onStopRecording={stopRecording}
        onCancelRecording={cancelRecording}
        onOpenManualNote={() => {
          setNoteToEdit(null);
          setManualModalVisible(true);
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

      {/* Slide-Over Navigation Drawer */}
      <AppDrawerMenu
        visible={drawerVisible}
        onClose={() => setDrawerVisible(false)}
        onOpenAccount={() => setAccountModalVisible(true)}
        onOpenSettings={() => setSettingsModalVisible(true)}
        onOpenFeedback={(tab) => {
          setFeedbackTab(tab);
          setFeedbackVisible(true);
        }}
      />

      {/* Tabbed Report Issue & Share Feedback Modal */}
      <FeedbackModal
        key={feedbackTab}
        visible={feedbackVisible}
        initialTab={feedbackTab}
        onClose={() => setFeedbackVisible(false)}
      />

      {/* Account Screen Modal */}
      <AccountModal
        visible={accountModalVisible}
        onClose={() => setAccountModalVisible(false)}
        totalWords={insights?.totalWords ?? 0}
        wpm={insights?.wpm ?? 0}
      />

      {/* Settings Screen Modal */}
      <SettingsModal
        visible={settingsModalVisible}
        onClose={() => setSettingsModalVisible(false)}
        onStoragePolicyApplied={() => {
          void refreshNotes();
          void refreshInsights();
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scrollContent: {
    paddingBottom: 110, // Generous padding so floating capsule never obscures notes
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xs,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  topBarRightSpacer: {
    width: 36,
    height: 36,
  },
  dateGroupSection: {
    gap: 8,
    marginBottom: 8,
  },
  dateGroupTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    letterSpacing: 0.5,
    color: colors.heroOrange,
    textTransform: "uppercase",
    marginTop: 4,
    marginBottom: 2,
  },
  topBarRightActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  profilePillBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 36,
    height: 36,
  },
  profilePillExhausted: {
    borderColor: "rgba(239, 68, 68, 0.4)",
    backgroundColor: "rgba(239, 68, 68, 0.08)",
  },
  userAvatarCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.heroOrange,
    alignItems: "center",
    justifyContent: "center",
  },
  topBarAvatarImage: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  userAvatarInitial: {
    fontSize: 12,
    fontFamily: fonts.bodySemiBold,
    color: "#FFFFFF",
  },
  guestCreditRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  guestCreditText: {
    fontSize: 12,
    fontFamily: fonts.displayMedium,
    color: "#F59E0B",
  },
  guestCreditTextExhausted: {
    color: "#EF4444",
  },
  brandTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  brandLogoWave: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2.5,
  },
  brandBar: {
    width: 3,
    backgroundColor: colors.textPrimary,
    borderRadius: 1.5,
  },
  brandTitle: {
    fontFamily: fonts.display,
    fontSize: 21,
    color: colors.textPrimary,
    letterSpacing: -0.4,
  },
  filterBar: {
    paddingHorizontal: 20,
    gap: 8,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  filterChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 13,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: {
    backgroundColor: "#FF5E3A",
    borderColor: "#FF5E3A",
    shadowColor: "#FF5E3A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  filterChipText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: colors.textSecondary,
  },
  filterChipTextActive: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
  streamHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  streamTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.heroGreen,
  },
  streamTitle: {
    fontFamily: fonts.display,
    fontSize: 20,
    color: colors.textPrimary,
    letterSpacing: -0.3,
  },
  streamSubtitle: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textTertiary,
    marginTop: 2,
  },
  streamHeaderRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  countBadge: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
  },
  countBadgeText: {
    fontFamily: fonts.mono,
    fontSize: 11,
    color: colors.textSecondary,
  },
  viewAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  viewAllText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: colors.textSecondary,
  },
  notesContainer: {
    paddingHorizontal: 20,
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  emptyRecentBox: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    gap: spacing.xs,
    marginVertical: spacing.sm,
  },
  emptyRecentTitle: {
    fontFamily: fonts.displayMedium,
    fontSize: 16,
    color: colors.textPrimary,
    marginTop: 4,
  },
  emptyRecentText: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: 18,
  },
  resetFilterBtn: {
    marginTop: spacing.xs,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceRaised,
  },
  resetFilterText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: colors.heroGreen,
  },
  profileAvatarBtn: {
    padding: 2,
  },
  profileAvatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.textPrimary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: colors.border,
  },
});
