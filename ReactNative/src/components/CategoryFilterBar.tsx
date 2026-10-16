import { View, Text, Pressable, ScrollView, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { CATEGORIES, NoteCategory, IconName } from "@/constants/categories";
import { colors, fonts, radii, spacing } from "@/theme";

export type CategoryFilterSelection = NoteCategory | "All";

export type CategoryFilterBarProps = {
  readonly selectedCategory: CategoryFilterSelection;
  readonly onSelectCategory: (category: CategoryFilterSelection) => void;
  readonly counts?: Partial<Record<CategoryFilterSelection, number>>;
};

type FilterItem = {
  readonly id: CategoryFilterSelection;
  readonly label: string;
  readonly icon: IconName;
};

const FILTER_ITEMS: readonly FilterItem[] = [
  { id: "All", label: "All", icon: "albums-outline" },
  ...CATEGORIES,
];

export default function CategoryFilterBar({
  selectedCategory,
  onSelectCategory,
  counts = {},
}: CategoryFilterBarProps) {
  function handlePress(category: CategoryFilterSelection) {
    if (category !== selectedCategory) {
      Haptics.selectionAsync();
      onSelectCategory(category);
    }
  }

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {FILTER_ITEMS.map((item) => {
          const isSelected = selectedCategory === item.id;
          const count = counts[item.id] ?? 0;

          return (
            <Pressable
              key={item.id}
              style={[styles.pill, isSelected && styles.pillActive]}
              onPress={() => handlePress(item.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${item.label} category filter`}
            >
              <Ionicons
                name={item.icon}
                size={14}
                color={isSelected ? colors.bg : colors.textSecondary}
              />
              <Text style={[styles.pillText, isSelected && styles.pillTextActive]}>
                {item.label}
              </Text>
              {count > 0 && (
                <View style={[styles.badge, isSelected && styles.badgeActive]}>
                  <Text style={[styles.badgeText, isSelected && styles.badgeTextActive]}>
                    {count}
                  </Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: spacing.sm,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.sm + 4,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
  },
  pillActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  pillText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.textSecondary,
  },
  pillTextActive: {
    color: colors.bg,
    fontFamily: fonts.bodySemiBold,
  },
  badge: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.pill,
    paddingHorizontal: 6,
    paddingVertical: 1,
    minWidth: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeActive: {
    backgroundColor: "rgba(0, 0, 0, 0.2)",
  },
  badgeText: {
    fontFamily: fonts.mono,
    fontSize: 10,
    color: colors.textTertiary,
  },
  badgeTextActive: {
    color: colors.bg,
  },
});
