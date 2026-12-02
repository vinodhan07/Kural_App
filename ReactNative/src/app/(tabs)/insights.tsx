import { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  useWindowDimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeIn } from "react-native-reanimated";

import { computeInsights, DayActivity, Insights } from "@/services/insightsStorage";
import { CATEGORIES, NoteCategory, IconName } from "@/constants/categories";
import { useAuth } from "@/context/AuthContext";
import { colors, fonts, radii, spacing } from "@/theme";

const ACTIVITY_WINDOW_DAYS = 70;

const categoryIconMap: Record<NoteCategory, IconName> = CATEGORIES.reduce(
  (acc, c) => ({ ...acc, [c.id]: c.icon }),
  {} as Record<NoteCategory, IconName>
);

function intensityColor(words: number): string {
  if (words <= 0) return "#221F2D";
  if (words < 30) return colors.accentMuted;
  if (words < 100) return "#A84A24";
  return colors.accent;
}

function buildWeeks(activity: DayActivity[]): (DayActivity | null)[][] {
  if (activity.length === 0) return [];
  const firstDate = new Date(`${activity[0].date}T00:00:00`);
  const padStart = firstDate.getDay();
  const padded: (DayActivity | null)[] = [...Array(padStart).fill(null), ...activity];
  while (padded.length % 7 !== 0) padded.push(null);

  const weeks: (DayActivity | null)[][] = [];
  for (let i = 0; i < padded.length; i += 7) {
    weeks.push(padded.slice(i, i + 7));
  }
  return weeks;
}

export default function InsightsScreen() {
  const { user } = useAuth();
  const [insights, setInsights] = useState<Insights | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const { width: windowWidth } = useWindowDimensions();

  const cardWidth = windowWidth - spacing.lg * 2;

  useFocusEffect(
    useCallback(() => {
      computeInsights(ACTIVITY_WINDOW_DAYS, user?.id).then(setInsights);
    }, [user?.id])
  );

  const weeks = useMemo(() => (insights ? buildWeeks(insights.activity) : []), [insights]);

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    const slideIndex = Math.round(offsetX / cardWidth);
    if (slideIndex !== activeSlide && slideIndex >= 0 && slideIndex < 4) {
      setActiveSlide(slideIndex);
    }
  };

  if (!insights) {
    return <SafeAreaView style={styles.safeArea} />;
  }

  const speedMultiplier = insights.wpm ? (insights.wpm / 40).toFixed(1) : null;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.eyebrow}>YOUR VOICE DATA</Text>
          <Text style={styles.title}>Insights & Analytics</Text>
          <Text style={styles.subtitle}>
            100% computed locally on your device — no audio or analytics leaves this phone.
          </Text>
        </View>

        {/* Carousel Header & Pagination Dots */}
        <View style={styles.carouselHeaderRow}>
          <Text style={styles.carouselPageTitle}>
            {activeSlide === 0
              ? "1. Volume & Time Saved"
              : activeSlide === 1
              ? "2. Consistency & Activity"
              : activeSlide === 2
              ? "3. Category & Workflow"
              : "4. Speed & Intelligence"}
          </Text>
          <View style={styles.paginationDots}>
            {[0, 1, 2, 3].map((idx) => (
              <View
                key={idx}
                style={[
                  styles.dot,
                  activeSlide === idx ? styles.dotActive : styles.dotInactive,
                ]}
              />
            ))}
          </View>
        </View>

        {/* 4-Card Horizontal Swipe Carousel */}
        <ScrollView
          horizontal
          pagingEnabled
          decelerationRate="fast"
          snapToInterval={cardWidth + spacing.sm}
          snapToAlignment="center"
          showsHorizontalScrollIndicator={false}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          contentContainerStyle={styles.carouselTrack}
        >
          {/* SLIDE 1: Volume & Time Saved */}
          <View style={[styles.carouselCard, { width: cardWidth }]}>
            <View style={styles.cardHeaderBadge}>
              <Ionicons name="time-outline" size={16} color={colors.accent} />
              <Text style={styles.cardBadgeText}>VOLUME & TIME SAVED</Text>
            </View>

            <View style={styles.primaryMetricBlock}>
              <Text style={styles.primaryMetricValue}>
                {insights.totalWords.toLocaleString()}
              </Text>
              <Text style={styles.primaryMetricLabel}>WORDS DICTATED SO FAR</Text>
            </View>

            <View style={styles.summaryBox}>
              <Text style={styles.summaryText}>
                You have spoken{" "}
                <Text style={styles.summaryHighlight}>
                  {insights.totalWords.toLocaleString()} words
                </Text>{" "}
                so far. Speaking rather than typing has saved you approximately{" "}
                <Text style={styles.summaryHighlight}>
                  {insights.timeSavedMinutes} minutes
                </Text>{" "}
                of writing time.
              </Text>
            </View>

            <View style={styles.miniStatsRow}>
              <View style={styles.miniStatItem}>
                <Text style={styles.miniStatValue}>{insights.todayWords}</Text>
                <Text style={styles.miniStatLabel}>WORDS TODAY</Text>
              </View>
              <View style={styles.miniDivider} />
              <View style={styles.miniStatItem}>
                <Text style={styles.miniStatValue}>{insights.totalNotes}</Text>
                <Text style={styles.miniStatLabel}>TOTAL NOTES</Text>
              </View>
              <View style={styles.miniDivider} />
              <View style={styles.miniStatItem}>
                <Text style={styles.miniStatValue}>
                  {insights.totalNotes > 0
                    ? Math.round(insights.totalWords / insights.totalNotes)
                    : 0}
                </Text>
                <Text style={styles.miniStatLabel}>AVG WORDS/NOTE</Text>
              </View>
            </View>
          </View>

          {/* SLIDE 2: Consistency, Weeks/Days Spoken & Heatmap */}
          <View style={[styles.carouselCard, { width: cardWidth }]}>
            <View style={styles.cardHeaderBadge}>
              <Ionicons name="flame" size={16} color={colors.accent} />
              <Text style={styles.cardBadgeText}>CONSISTENCY & ACTIVITY</Text>
            </View>

            <View style={styles.streakHeader}>
              <View style={styles.streakTitleRow}>
                <Ionicons name="flame" size={24} color={colors.accent} style={{ marginRight: 6 }} />
                <Text style={styles.streakValue}>{insights.currentStreak} day streak</Text>
              </View>
              <Text style={styles.streakFootnote}>Longest: {insights.longestStreak} days</Text>
            </View>

            <View style={styles.summaryBox}>
              <Text style={styles.summaryText}>
                Active across{" "}
                <Text style={styles.summaryHighlight}>{insights.activeWeeksCount} weeks</Text> and{" "}
                <Text style={styles.summaryHighlight}>{insights.activeDaysCount} days</Text> of
                dictation.
              </Text>
            </View>

            {/* 70-day contribution heatmap with clean visible cells */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.heatmapScroll}
            >
              <View style={styles.heatmap}>
                {weeks.map((week, wi) => (
                  <View key={wi} style={styles.heatmapColumn}>
                    {week.map((day, di) => (
                      <View
                        key={di}
                        style={[
                          styles.heatmapCell,
                          {
                            backgroundColor: day ? intensityColor(day.words) : "transparent",
                            borderColor:
                              day && day.words > 0 ? "transparent" : "#2E2A3C",
                          },
                        ]}
                      />
                    ))}
                  </View>
                ))}
              </View>
            </ScrollView>

            <View style={styles.legendRow}>
              <Text style={styles.legendLabel}>Less</Text>
              <View
                style={[
                  styles.legendSwatch,
                  { backgroundColor: "#221F2D", borderColor: "#2E2A3C", borderWidth: 1 },
                ]}
              />
              <View style={[styles.legendSwatch, { backgroundColor: colors.accentMuted }]} />
              <View style={[styles.legendSwatch, { backgroundColor: "#A84A24" }]} />
              <View style={[styles.legendSwatch, { backgroundColor: colors.accent }]} />
              <Text style={styles.legendLabel}>More</Text>
            </View>
          </View>

          {/* SLIDE 3: Categories & Workflow Distribution */}
          <View style={[styles.carouselCard, { width: cardWidth }]}>
            <View style={styles.cardHeaderBadge}>
              <Ionicons name="grid-outline" size={16} color={colors.accent} />
              <Text style={styles.cardBadgeText}>CATEGORIES & WORKFLOW</Text>
            </View>

            <View style={styles.summaryBox}>
              <Text style={styles.summaryText}>
                Speech is categorized dynamically based on your spoken keywords and intent.
              </Text>
            </View>

            <View style={styles.categoryProgressList}>
              {insights.categoryBreakdown.map((item) => (
                <View key={item.category} style={styles.categoryProgressItem}>
                  <View style={styles.categoryProgressLabelRow}>
                    <View style={styles.categoryProgressTitleRow}>
                      <Ionicons
                        name={categoryIconMap[item.category] ?? "document-text-outline"}
                        size={14}
                        color={colors.accent}
                        style={{ marginRight: 6 }}
                      />
                      <Text style={styles.categoryProgressName}>{item.category}</Text>
                    </View>
                    <Text style={styles.categoryProgressCount}>
                      {item.count} notes ({item.percentage}%)
                    </Text>
                  </View>

                  <View style={styles.progressBarTrack}>
                    <View
                      style={[
                        styles.progressBarFill,
                        { width: `${Math.max(item.percentage, item.count > 0 ? 6 : 0)}%` },
                      ]}
                    />
                  </View>
                </View>
              ))}
            </View>

            <View style={styles.appDestinationBox}>
              <Ionicons name="share-social-outline" size={14} color={colors.textSecondary} />
              <Text style={styles.appDestinationText}>
                Export notes directly to WhatsApp, Slack, Gmail, or Notion via native Android Share.
              </Text>
            </View>
          </View>

          {/* SLIDE 4: Speed (WPM) & Vocabulary Mastery */}
          <View style={[styles.carouselCard, { width: cardWidth }]}>
            <View style={styles.cardHeaderBadge}>
              <Ionicons name="speedometer-outline" size={16} color={colors.accent} />
              <Text style={styles.cardBadgeText}>SPEED & INTELLIGENCE</Text>
            </View>

            <View style={styles.primaryMetricBlock}>
              <Text style={styles.primaryMetricValue}>
                {insights.wpm ? `${insights.wpm}` : "—"}
              </Text>
              <Text style={styles.primaryMetricLabel}>WORDS PER MINUTE (WPM)</Text>
            </View>

            <View style={styles.summaryBox}>
              <Text style={styles.summaryText}>
                {insights.wpm
                  ? `Speaking at ${insights.wpm} WPM is roughly ${speedMultiplier}x faster than standard typing (40 WPM).`
                  : "Record a few more voice notes to calculate your speaking velocity."}
              </Text>
            </View>

            <View style={styles.miniStatsRow}>
              <View style={styles.miniStatItem}>
                <Text style={styles.miniStatValue}>{insights.totalExpansions}</Text>
                <Text style={styles.miniStatLabel}>EXPANSIONS</Text>
              </View>
              <View style={styles.miniDivider} />
              <View style={styles.miniStatItem}>
                <Text style={styles.miniStatValue}>{insights.dictionaryWordUses}</Text>
                <Text style={styles.miniStatLabel}>DICT WORDS</Text>
              </View>
              <View style={styles.miniDivider} />
              <View style={styles.miniStatItem}>
                <Text style={styles.miniStatValue}>
                  {Math.round(insights.totalSpeakingMs / 60000)}m
                </Text>
                <Text style={styles.miniStatLabel}>TALK TIME</Text>
              </View>
            </View>
          </View>
        </ScrollView>

        <Text style={styles.swipeHintText}>Swipe left / right to see all 4 insight views</Text>

        {/* Global Summary Grid */}
        <Animated.View entering={FadeIn.duration(260)} style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{insights.wpm ?? "—"}</Text>
            <Text style={styles.statLabel}>WORDS PER MINUTE</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{insights.totalWords.toLocaleString()}</Text>
            <Text style={styles.statLabel}>WORDS DICTATED</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{insights.totalExpansions.toLocaleString()}</Text>
            <Text style={styles.statLabel}>SNIPPET EXPANSIONS</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{insights.dictionaryWordUses.toLocaleString()}</Text>
            <Text style={styles.statLabel}>DICTIONARY WORDS USED</Text>
          </View>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scrollContent: {
    paddingBottom: spacing.xl,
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
    fontSize: 26,
    color: colors.textPrimary,
    marginTop: 2,
  },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 4,
  },
  carouselHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    marginTop: spacing.lg,
    marginBottom: spacing.xs,
  },
  carouselPageTitle: {
    fontFamily: fonts.mono,
    fontSize: 12,
    color: colors.accent,
    letterSpacing: 0.5,
  },
  paginationDots: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  dot: {
    height: 6,
    borderRadius: 3,
  },
  dotActive: {
    width: 20,
    backgroundColor: colors.accent,
  },
  dotInactive: {
    width: 6,
    backgroundColor: "#353043",
  },
  carouselTrack: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  carouselCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    minHeight: 280,
    justifyContent: "space-between",
  },
  cardHeaderBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: spacing.xs,
  },
  cardBadgeText: {
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 1,
    color: colors.accent,
  },
  primaryMetricBlock: {
    marginVertical: spacing.xs,
  },
  primaryMetricValue: {
    fontFamily: fonts.display,
    fontSize: 34,
    color: colors.textPrimary,
  },
  primaryMetricLabel: {
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 1,
    color: colors.textSecondary,
    marginTop: 2,
  },
  summaryBox: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.md,
    padding: spacing.sm,
    marginVertical: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
  },
  summaryText: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: colors.textSecondary,
  },
  summaryHighlight: {
    color: colors.textPrimary,
    fontWeight: "600",
  },
  miniStatsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  miniStatItem: {
    flex: 1,
    alignItems: "center",
  },
  miniStatValue: {
    fontFamily: fonts.display,
    fontSize: 16,
    color: colors.textPrimary,
  },
  miniStatLabel: {
    fontFamily: fonts.mono,
    fontSize: 9,
    color: colors.textTertiary,
    marginTop: 2,
  },
  miniDivider: {
    width: 1,
    height: 22,
    backgroundColor: colors.border,
  },
  streakHeader: {
    marginVertical: spacing.xs,
  },
  streakTitleRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  streakValue: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.textPrimary,
  },
  streakFootnote: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.textTertiary,
    marginTop: 2,
  },
  heatmapScroll: {
    paddingVertical: spacing.xs,
  },
  heatmap: {
    flexDirection: "row",
    gap: 4,
  },
  heatmapColumn: {
    gap: 4,
  },
  heatmapCell: {
    width: 10,
    height: 10,
    borderRadius: 2,
    borderWidth: 1,
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-end",
    marginTop: 4,
  },
  legendSwatch: {
    width: 8,
    height: 8,
    borderRadius: 2,
  },
  legendLabel: {
    fontFamily: fonts.mono,
    fontSize: 9,
    color: colors.textTertiary,
    marginHorizontal: 2,
  },
  categoryProgressList: {
    gap: 8,
    marginVertical: spacing.xs,
  },
  categoryProgressItem: {
    gap: 3,
  },
  categoryProgressLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  categoryProgressTitleRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  categoryProgressName: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: colors.textPrimary,
  },
  categoryProgressCount: {
    fontFamily: fonts.mono,
    fontSize: 10,
    color: colors.textTertiary,
  },
  progressBarTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.surfaceRaised,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: colors.accent,
    borderRadius: 3,
  },
  appDestinationBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  appDestinationText: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.textTertiary,
  },
  swipeHintText: {
    fontFamily: fonts.mono,
    fontSize: 10,
    color: colors.textTertiary,
    textAlign: "center",
    marginTop: spacing.xs,
    marginBottom: spacing.md,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  statCard: {
    flexBasis: "47%",
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  statValue: {
    fontFamily: fonts.display,
    fontSize: 24,
    color: colors.textPrimary,
  },
  statLabel: {
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 1,
    color: colors.textSecondary,
    marginTop: 4,
  },
});
