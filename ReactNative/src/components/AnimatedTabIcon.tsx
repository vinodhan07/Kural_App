import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import type { ColorValue } from "react-native";
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";

type Props = {
  name: keyof typeof Ionicons.glyphMap;
  color: ColorValue;
  size: number;
  focused: boolean;
};

export default function AnimatedTabIcon({ name, size, focused }: Props) {
  "use no memo";

  const scale = useSharedValue(1);

  useEffect(() => {
    if (focused) {
      scale.value = 0.82;
      scale.value = withSpring(1.08, { damping: 10, stiffness: 220, mass: 0.8 });
    } else {
      scale.value = withSpring(1, { damping: 14, stiffness: 180 });
    }
  }, [focused, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={[styles.container, animatedStyle]}>
      {focused ? (
        <View style={styles.activePill}>
          <Ionicons name={name} color="#FFFFFF" size={size} />
        </View>
      ) : (
        <View style={styles.inactiveWrapper}>
          <Ionicons name={name} color="#8E9BAE" size={size} />
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
  },
  activePill: {
    width: 48,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#FF5E3A", // VibeMove signature coral-orange
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#FF5E3A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  inactiveWrapper: {
    width: 48,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
  },
});
