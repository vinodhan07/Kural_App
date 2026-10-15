import { useEffect, useMemo } from "react";
import { View, StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  withDelay,
  Easing,
  cancelAnimation,
} from "react-native-reanimated";

type Props = {
  active: boolean;
  color: string;
  barCount?: number;
  height?: number;
};

const MIN_SCALE = 0.18;

function Bar({ active, color, height, delay, speed }: {
  active: boolean;
  color: string;
  height: number;
  delay: number;
  speed: number;
}) {
  "use no memo";

  const scale = useSharedValue(MIN_SCALE);

  useEffect(() => {
    if (active) {
      const loop = withRepeat(
        withSequence(
          withTiming(1, {
            duration: speed,
            easing: Easing.inOut(Easing.quad),
          }),
          withTiming(MIN_SCALE + Math.random() * 0.3, {
            duration: speed * 0.8,
            easing: Easing.inOut(Easing.quad),
          })
        ),
        -1,
        true
      );
      scale.value = withDelay(delay, loop);
    } else {
      cancelAnimation(scale);
      scale.value = withTiming(MIN_SCALE, { duration: 250 });
    }
  }, [active, scale, speed, delay]);

  const style = useAnimatedStyle(() => ({
    transform: [{ scaleY: scale.value }],
  }));

  return (
    <View style={[styles.barTrack, { height }]}>
      <Animated.View style={[styles.bar, style, { backgroundColor: color, height }]} />
    </View>
  );
}

export default function VoiceWaveform({ active, color, barCount = 9, height = 48 }: Props) {
  "use no memo";

  const bars = useMemo(
    () =>
      Array.from({ length: barCount }).map((_, i) => ({
        key: i,
        delay: i * 60,
        // Deterministic pseudo-variation (not Math.random) so each bar's rhythm differs
        // without violating render purity.
        speed: 420 + ((i * 97) % 260),
      })),
    [barCount]
  );

  return (
    <View style={[styles.row, { height }]}>
      {bars.map((bar) => (
        <Bar key={bar.key} active={active} color={color} height={height} delay={bar.delay} speed={bar.speed} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  barTrack: {
    width: 4,
    justifyContent: "center",
  },
  bar: {
    width: 4,
    borderRadius: 2,
  },
});
