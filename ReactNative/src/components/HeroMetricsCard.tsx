import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  NativeSyntheticEvent,
  NativeScrollEvent,
  useWindowDimensions,
} from "react-native";

import { colors, fonts, spacing } from "@/theme";

import Animated, { FadeInDown } from "react-native-reanimated";

interface HeroMetricsCardProps {
  totalWords: number;
  timeSavedMinutes: number;
  activeWeeksCount: number;
  currentStreak: number;
  wpm: number | null;
}

export const HeroMetricsCard: React.FC<HeroMetricsCardProps> = ({
  totalWords,
  timeSavedMinutes,
  activeWeeksCount,
  currentStreak,
  wpm,
}) => {
  const [activeSlide, setActiveSlide] = useState(0);
  const { width: windowWidth } = useWindowDimensions();

  const slideWidth = windowWidth;
  const cardWidth = windowWidth - 40;

  const drSeussBooks = Math.floor(totalWords / 1500);
  const speedRatio = wpm ? (wpm / 40).toFixed(1) : null;

  const slides = [
    {
      value: `${totalWords.toLocaleString()} words`,
      label: "spoken so far",
      subtext:
        drSeussBooks > 0
          ? `About ${drSeussBooks} Dr. Seuss book${drSeussBooks > 1 ? "s" : ""} long!`
          : "Dictate a note to start counting",
    },
    {
      value: `${timeSavedMinutes} mins saved`,
      label: "productive time saved",
      subtext: speedRatio
        ? `You speak ${speedRatio}x the speed of typing at 40 WPM`
        : "Compared with typing at 40 WPM",
    },
    {
      value: `${activeWeeksCount} week${activeWeeksCount === 1 ? "" : "s"}`,
      label: "consistent dictation",
      subtext:
        currentStreak > 0 ? `${currentStreak}-day streak` : "Dictate today to start a streak",
    },
    {
      value: wpm ? `${wpm} WPM` : "— WPM",
      label: "speaking velocity",
      subtext: wpm ? "Average across your recordings" : "Record a note to measure your speed",
    },
  ];

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    const slideIndex = Math.round(offsetX / slideWidth);
    if (slideIndex !== activeSlide && slideIndex >= 0 && slideIndex < slides.length) {
      setActiveSlide(slideIndex);
    }
  };

  return (
    <Animated.View
      entering={FadeInDown.springify().damping(16).mass(0.85).delay(100)}
      style={styles.wrapper}
    >
      {/* Horizontal Swipable Container */}
      <ScrollView
        horizontal
        pagingEnabled
        decelerationRate="fast"
        snapToInterval={slideWidth}
        snapToAlignment="center"
        showsHorizontalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={16}
      >
        {slides.map((slide, idx) => (
          <View key={idx} style={[styles.slideContainer, { width: slideWidth }]}>
            <View style={[styles.card, { width: cardWidth }]}>
              <Text style={styles.heroNumber} numberOfLines={1} adjustsFontSizeToFit>
                {slide.value}
              </Text>
              <Text style={styles.heroLabel}>{slide.label}</Text>
              <Text style={styles.heroSubtext}>{slide.subtext}</Text>
            </View>
          </View>
        ))}
      </ScrollView>

      {/* 4 Minimalist Pagination Dots */}
      <View style={styles.paginationRow}>
        {slides.map((_, idx) => (
          <View
            key={idx}
            style={[
              styles.dot,
              activeSlide === idx ? styles.dotActive : styles.dotInactive,
            ]}
          />
        ))}
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginVertical: spacing.sm,
  },
  slideContainer: {
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 24,
    paddingVertical: 36,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 185,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 14,
    elevation: 3,
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.04)",
  },
  heroNumber: {
    fontFamily: fonts.editorial,
    fontSize: 44,
    lineHeight: 50,
    color: colors.heroGreen,
    letterSpacing: -0.5,
    textAlign: "center",
  },
  heroLabel: {
    fontFamily: fonts.body,
    fontSize: 16,
    color: colors.textPrimary,
    marginTop: 8,
    textAlign: "center",
  },
  heroSubtext: {
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
    color: colors.textSecondary,
    marginTop: 6,
    textAlign: "center",
  },
  paginationRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 14,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  dotActive: {
    backgroundColor: "#FF5E3A",
    width: 16,
    height: 6,
    borderRadius: 3,
  },
  dotInactive: {
    backgroundColor: "#D1D5DB",
  },
});
