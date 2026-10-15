import { useCallback, useMemo, useState } from "react";
import { View, Text, StyleSheet, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import Animated, { FadeIn } from "react-native-reanimated";

import { computeInsights, DayActivity, Insights } from "@/services/insightsStorage";
import { colors, fonts, radii, spacing } from "@/theme";

const ACTIVITY_WINDOW_DAYS = 70;

function intensityColor(words: number): string {
  if (words <= 0) return colors.surface;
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
  const [insights, setInsights] = useState<Insights | null>(null);

  useFocusEffect(
    useCallback(() => {
      computeInsights(ACTIVITY_WINDOW_DAYS).then(setInsights);
    }, [])
  );

  const weeks = useMemo(() => (insights ? buildWeeks(insights.activity) : []), [insights]);

  if (!insights) {
    return <SafeAreaView style={styles.safeArea} />;
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <Text style={styles.eyebrow}>YOUR DATA</Text>
          <Text style={styles.title}>Insights</Text>
          <Text style={styles.subtitle}>
            Computed from the recordings stored on this device — nothing is sent anywhere else.
          </Text>
        </View>

        <Animated.View entering={FadeIn.duration(260)} style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{insights.wpm ?? "—"}</Text>
            <Text style={styles.statLabel}>WORDS PER MINUTE</Text>
            {insights.wpm === null && (
              <Text style={styles.statFootnote}>Record a few notes to calculate this</Text>
            )}
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{insights.totalWords.toLocaleString()}</Text>
            <Text style={styles.statLabel}>WORDS DICTATED</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{insights.totalExpansions.toLocaleString()}</Text>
            <Text style={styles.statLabel}>SNIPPET EXPANSIONS</Text>
            <Text style={styles.statFootnote}>Triggers replaced by Snippets</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{insights.dictionaryWordUses.toLocaleString()}</Text>
            <Text style={styles.statLabel}>DICTIONARY WORDS USED</Text>
            <Text style={styles.statFootnote}>Times your vocabulary appeared in speech</Text>
          </View>
        </Animated.View>

        <View style={styles.streakCard}>
          <View style={styles.streakHeader}>
            <View>
              <Text style={styles.streakValue}>{insights.currentStreak} day streak</Text>
              <Text style={styles.statFootnote}>Longest: {insights.longestStreak} days</Text>
            </View>
          </View>

          <View style={styles.heatmap}>
            {weeks.map((week, wi) => (
              <View key={wi} style={styles.heatmapColumn}>
                {week.map((day, di) => (
                  <View
                    key={di}
                    style={[
                      styles.heatmapCell,
                      { backgroundColor: day ? intensityColor(day.words) : "transparent" },
                    ]}
                  />
                ))}
              </View>
            ))}
          </View>

          <View style={styles.legendRow}>
            <Text style={styles.legendLabel}>Less</Text>
            <View style={[styles.legendSwatch, { backgroundColor: colors.surface }]} />
            <View style={[styles.legendSwatch, { backgroundColor: colors.accentMuted }]} />
            <View style={[styles.legendSwatch, { backgroundColor: "#A84A24" }]} />
            <View style={[styles.legendSwatch, { backgroundColor: colors.accent }]} />
            <Text style={styles.legendLabel}>More</Text>
          </View>
        </View>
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
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    marginTop: spacing.lg,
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
    fontSize: 28,
    color: colors.textPrimary,
  },
  statLabel: {
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 1,
    color: colors.textSecondary,
    marginTop: 6,
  },
  statFootnote: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.textTertiary,
    marginTop: 4,
  },
  streakCard: {
    marginTop: spacing.md,
    marginHorizontal: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  streakHeader: {
    marginBottom: spacing.md,
  },
  streakValue: {
    fontFamily: fonts.display,
    fontSize: 20,
    color: colors.textPrimary,
  },
  heatmap: {
    flexDirection: "row",
    gap: 4,
  },
  heatmapColumn: {
    gap: 4,
  },
  heatmapCell: {
    width: 11,
    height: 11,
    borderRadius: 3,
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: spacing.md,
    alignSelf: "flex-end",
  },
  legendSwatch: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  legendLabel: {
    fontFamily: fonts.mono,
    fontSize: 10,
    color: colors.textTertiary,
    marginHorizontal: 2,
  },
});
