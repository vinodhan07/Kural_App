import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, StyleProp, TextStyle, ViewStyle } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

interface TextAnimateProps {
  children: string;
  animation?: "blurInUp" | "typing" | "fadeInUp";
  by?: "character" | "word";
  duration?: number; // total duration or speed factor
  delay?: number;
  style?: StyleProp<TextStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  onComplete?: () => void;
}

// Single Character / Word for BlurInUp with spring and blur simulation
const AnimatedBlurChar: React.FC<{
  char: string;
  index: number;
  delayMs: number;
  style?: StyleProp<TextStyle>;
}> = ({ char, index, delayMs, style }) => {
  "use no memo";

  return (
    <Animated.View
      entering={FadeInDown.delay(delayMs + index * 42)
        .duration(360)
        .springify()
        .damping(14)
        .stiffness(160)
        .mass(0.85)}
      style={styles.charWrapper}
    >
      <Text style={style}>{char === " " ? "\u00A0" : char}</Text>
    </Animated.View>
  );
};

export const TextAnimate: React.FC<TextAnimateProps> = ({
  children,
  animation = "blurInUp",
  by = "character",
  duration,
  delay = 0,
  style,
  containerStyle,
}) => {
  "use no memo";

  // Typing effect state: reveals characters incrementally
  const [displayedLength, setDisplayedLength] = useState(
    animation === "typing" ? 0 : children.length
  );

  useEffect(() => {
    if (animation !== "typing") return;

    let current = 0;
    const totalChars = children.length;
    // Smoother typing speed (~48ms per character) for deliberate readable pacing
    const intervalMs = duration ? Math.max(20, Math.floor(duration / totalChars)) : 48;

    const timeout = setTimeout(() => {
      const timer = setInterval(() => {
        current += 1;
        setDisplayedLength(current);
        if (current >= totalChars) {
          clearInterval(timer);
        }
      }, intervalMs);

      return () => clearInterval(timer);
    }, delay);

    return () => clearTimeout(timeout);
  }, [children, animation, delay, duration]);

  if (animation === "typing") {
    const visibleText = children.slice(0, displayedLength);
    const isTypingActive = displayedLength < children.length;

    return (
      <View style={[styles.typingContainer, containerStyle]}>
        <Text style={style}>
          {visibleText}
          {isTypingActive && <Text style={styles.cursor}>|</Text>}
        </Text>
      </View>
    );
  }

  // blurInUp / fadeInUp character or word splitting
  const tokens = by === "character" ? children.split("") : children.split(" ");

  return (
    <View style={[styles.inlineRow, containerStyle]}>
      {tokens.map((token, idx) => (
        <AnimatedBlurChar
          key={`${token}_${idx}`}
          char={token}
          index={idx}
          delayMs={delay}
          style={style}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  inlineRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
  },
  charWrapper: {
    overflow: "visible",
  },
  typingContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
  },
  cursor: {
    opacity: 0.8,
    color: "#FF5E3A",
    fontWeight: "bold",
  },
});
