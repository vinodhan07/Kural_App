import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Dimensions,
  Platform,
} from "react-native";
import Svg, { Line, Circle, G, Path } from "react-native-svg";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withRepeat,
  withSequence,
  withDelay,
  Easing,
  FadeIn,
  FadeInDown,
  runOnJS,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { fonts } from "@/theme";
import { TextAnimate } from "@/components/TextAnimate";
import { useAuth } from "@/context/AuthContext";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const SVG_SIZE = Math.min(SCREEN_WIDTH * 0.96, 380);
const CENTER = SVG_SIZE / 2;

interface AnimatedLogoSplashProps {
  onFinish: () => void;
  durationMs?: number; // Optional auto-dismiss timer; omitted = stays until user taps "Get started"
}

// Waveform bar component with organic AI speech movement
const DynamicWaveBar: React.FC<{
  baseHeight: number;
  maxHeight: number;
  delayMs: number;
}> = ({ baseHeight, maxHeight, delayMs }) => {
  "use no memo";
  const heightAnim = useSharedValue(baseHeight);

  useEffect(() => {
    heightAnim.value = withDelay(
      delayMs,
      withRepeat(
        withSequence(
          withTiming(maxHeight, { duration: 320, easing: Easing.inOut(Easing.quad) }),
          withTiming(baseHeight * 0.65, { duration: 260, easing: Easing.inOut(Easing.quad) }),
          withTiming(maxHeight * 0.85, { duration: 340, easing: Easing.inOut(Easing.quad) }),
          withTiming(baseHeight, { duration: 290, easing: Easing.inOut(Easing.quad) })
        ),
        -1,
        true
      )
    );
  }, [baseHeight, maxHeight, delayMs, heightAnim]);

  const animatedStyle = useAnimatedStyle(() => ({
    height: heightAnim.value,
  }));

  return <Animated.View style={[styles.waveBar, animatedStyle]} />;
};

// Generates the radial constellation rays and connected neural nodes matching the Expo Dribbble shot
function generateConstellationData() {
  const NUM_SPOKES = 48;
  const spokes = [];
  const nodes = [];
  const crossLinks = [];

  for (let i = 0; i < NUM_SPOKES; i++) {
    // Angular distribution around 360 degrees with natural organic jitter
    const angle = (i / NUM_SPOKES) * 2 * Math.PI + (Math.sin(i * 3.7) * 0.05);
    const innerRadius = 52; // Hidden under 108px center card
    // Varying ray lengths between 105px and 175px
    const outerRadius = 105 + Math.abs(Math.sin(i * 1.8 + 0.4)) * 68;

    const x1 = CENTER + Math.cos(angle) * innerRadius;
    const y1 = CENTER + Math.sin(angle) * innerRadius;
    const x2 = CENTER + Math.cos(angle) * outerRadius;
    const y2 = CENTER + Math.sin(angle) * outerRadius;

    spokes.push({ id: `spoke-${i}`, x1, y1, x2, y2 });

    // Primary node at outer edge
    const nodeR = 1.6 + (i % 3 === 0 ? 1.6 : 0);
    nodes.push({
      id: `node-${i}`,
      cx: x2,
      cy: y2,
      r: nodeR,
      opacity: 0.65 + (i % 4) * 0.08,
    });

    // Secondary intermediate node on some rays
    if (i % 2 === 0) {
      const midR = innerRadius + (outerRadius - innerRadius) * (0.45 + (i % 5) * 0.08);
      const mx = CENTER + Math.cos(angle) * midR;
      const my = CENTER + Math.sin(angle) * midR;
      nodes.push({
        id: `mid-node-${i}`,
        cx: mx,
        cy: my,
        r: 1.8,
        opacity: 0.5,
      });
    }

    // Interconnecting transverse threads between adjacent spokes
    if (i > 0 && i % 3 === 0) {
      const prevAngle = ((i - 1) / NUM_SPOKES) * 2 * Math.PI;
      const prevR = 110 + Math.abs(Math.sin((i - 1) * 1.8)) * 40;
      const px = CENTER + Math.cos(prevAngle) * prevR;
      const py = CENTER + Math.sin(prevAngle) * prevR;
      crossLinks.push({ id: `cross-${i}`, x1: x2, y1: y2, x2: px, y2: py });
    }
  }

  return { spokes, nodes, crossLinks };
}

export const AnimatedLogoSplash: React.FC<AnimatedLogoSplashProps> = ({
  onFinish,
  durationMs,
}) => {
  "use no memo";

  const [hasExited, setHasExited] = useState(false);
  const { signInWithGoogle } = useAuth();

  // Constellation data
  const constellation = useMemo(() => generateConstellationData(), []);

  // Shared animation values matching exact video timeline
  const containerScale = useSharedValue(1);
  const containerOpacity = useSharedValue(1);

  // Phase 1: Card emerges blank and floats into hero position (0ms - 500ms)
  const cardScale = useSharedValue(0.75);
  const cardTranslateY = useSharedValue(22);
  const cardOpacity = useSharedValue(0);
  const cardFloatY = useSharedValue(0);

  // Phase 2: Logo mark materializes inside card (450ms - 1000ms)
  const logoMarkOpacity = useSharedValue(0);
  const logoMarkScale = useSharedValue(0.65);

  // Phase 3: Radial constellation bursts outward in 360 degrees (950ms)
  const constellationScale = useSharedValue(0.08);
  const constellationOpacity = useSharedValue(0);
  const constellationPulse = useSharedValue(1);
  const auraScale = useSharedValue(0.3);
  const auraOpacity = useSharedValue(0);

  const triggerExit = () => {
    if (hasExited) return;
    setHasExited(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    containerScale.value = withTiming(1.06, { duration: 380, easing: Easing.out(Easing.quad) });
    containerOpacity.value = withTiming(0, { duration: 340, easing: Easing.out(Easing.quad) }, (finished) => {
      if (finished) {
        runOnJS(onFinish)();
      }
    });
  };

  useEffect(() => {
    // 1. Card emergence (empty glowing squircle floating up)
    cardOpacity.value = withTiming(1, { duration: 380 });
    cardScale.value = withSpring(1, { damping: 14, stiffness: 125, mass: 0.9 });
    cardTranslateY.value = withSpring(0, { damping: 14, stiffness: 125, mass: 0.9 });

    // Subtle perpetual float after settling
    cardFloatY.value = withDelay(
      850,
      withRepeat(
        withSequence(
          withTiming(-4, { duration: 2200, easing: Easing.inOut(Easing.ease) }),
          withTiming(3, { duration: 2200, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        true
      )
    );

    // 2. Logo inside card materializes and solidifies into pitch black
    logoMarkOpacity.value = withDelay(480, withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) }));
    logoMarkScale.value = withDelay(480, withSpring(1, { damping: 13, stiffness: 140 }));

    // 3. THE BURST: Constellation shoots out 360 degrees from behind card
    constellationScale.value = withDelay(
      960,
      withSpring(1, { damping: 11, stiffness: 115, mass: 0.85 })
    );
    constellationOpacity.value = withDelay(960, withTiming(1, { duration: 320 }));
    auraScale.value = withDelay(960, withSpring(1, { damping: 12, stiffness: 120 }));
    auraOpacity.value = withDelay(960, withTiming(0.45, { duration: 500 }));

    // 4. Perpetual organic breathing of constellation
    constellationPulse.value = withDelay(
      1800,
      withRepeat(
        withSequence(
          withTiming(1.045, { duration: 2400, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.965, { duration: 2400, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        true
      )
    );

    // Auto-transition timer (only if durationMs is explicitly provided)
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (durationMs && durationMs > 0) {
      timer = setTimeout(() => {
        triggerExit();
      }, durationMs);
    }

    return () => {
      if (timer) clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [durationMs]);

  const animatedContainerStyle = useAnimatedStyle(() => ({
    opacity: containerOpacity.value,
    transform: [{ scale: containerScale.value }],
  }));

  const animatedCardStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
    transform: [
      { translateY: cardTranslateY.value + cardFloatY.value },
      { scale: cardScale.value },
    ],
  }));

  const animatedConstellationStyle = useAnimatedStyle(() => ({
    opacity: constellationOpacity.value,
    transform: [{ scale: constellationScale.value * constellationPulse.value }],
  }));

  const animatedAuraStyle = useAnimatedStyle(() => ({
    opacity: auraOpacity.value,
    transform: [{ scale: auraScale.value }],
  }));

  const animatedLogoStyle = useAnimatedStyle(() => ({
    opacity: logoMarkOpacity.value,
    transform: [{ scale: logoMarkScale.value }],
  }));

  return (
    <View style={styles.fullscreenBackdrop}>
      <Animated.View style={[styles.contentContainer, animatedContainerStyle]}>
        {/* Central Stage: Radial Constellation Network + Card */}
        <View style={styles.stageArea}>
          {/* Ambient soft glow aura that blooms during burst */}
          <Animated.View style={[styles.ambientAura, animatedAuraStyle]} />

          {/* Constellation SVG Network (Bursts outward in 360 degrees) */}
          <Animated.View style={[styles.svgWrapper, animatedConstellationStyle]}>
            <Svg width={SVG_SIZE} height={SVG_SIZE} viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}>
              {/* Transversal connecting threads */}
              <G stroke="#222834" strokeWidth="0.8" opacity="0.7">
                {constellation.crossLinks.map((link) => (
                  <Line
                    key={link.id}
                    x1={link.x1}
                    y1={link.y1}
                    x2={link.x2}
                    y2={link.y2}
                  />
                ))}
              </G>

              {/* Radial Spokes */}
              <G stroke="#333D4D" strokeWidth="0.95" opacity="0.85">
                {constellation.spokes.map((spoke) => (
                  <Line
                    key={spoke.id}
                    x1={spoke.x1}
                    y1={spoke.y1}
                    x2={spoke.x2}
                    y2={spoke.y2}
                  />
                ))}
              </G>

              {/* Neural Nodes / Dots */}
              <G fill="#FF5E3A">
                {constellation.nodes.map((node, nIdx) => (
                  <Circle
                    key={node.id}
                    cx={node.cx}
                    cy={node.cy}
                    r={node.r}
                    fill={nIdx % 3 === 0 ? "#FF5E3A" : "#64748B"}
                    opacity={node.opacity}
                  />
                ))}
              </G>
            </Svg>
          </Animated.View>

          {/* Central Floating App Icon Card with My Voice Waveform Emblem */}
          <Animated.View style={[styles.appIconCard, animatedCardStyle]}>
            <Animated.View style={[styles.logoContentRow, animatedLogoStyle]}>
              <DynamicWaveBar baseHeight={14} maxHeight={34} delayMs={40} />
              <DynamicWaveBar baseHeight={26} maxHeight={52} delayMs={110} />
              <DynamicWaveBar baseHeight={18} maxHeight={38} delayMs={180} />
              <DynamicWaveBar baseHeight={30} maxHeight={58} delayMs={70} />
              <DynamicWaveBar baseHeight={12} maxHeight={28} delayMs={150} />
            </Animated.View>
          </Animated.View>
        </View>

        {/* Hero Headline & Subtitle - Slides up in harmony with constellation burst */}
        <Animated.View
          entering={FadeInDown.delay(1050).springify().damping(15).mass(0.9)}
          style={styles.heroSection}
        >
          <TextAnimate
            animation="blurInUp"
            by="character"
            delay={900}
            style={styles.heroTitlePrimary}
          >
            My Voice
          </TextAnimate>

          <TextAnimate
            animation="typing"
            delay={1400}
            style={styles.heroDescription}
            containerStyle={{ minHeight: 44, marginTop: 12, paddingHorizontal: 8 }}
          >
            Local-first voice AI agent to capture, structure, and execute your thoughts in real time.
          </TextAnimate>

          {/* Action Button Pillars */}
          <View style={styles.actionRow}>
            <Pressable
              style={({ pressed }) => [
                styles.primaryPillBtn,
                pressed && { opacity: 0.88, transform: [{ scale: 0.985 }] },
              ]}
              onPress={triggerExit}
              accessibilityRole="button"
              accessibilityLabel="Get started"
            >
              <Text style={styles.primaryPillText}>Get started →</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.googlePillBtn,
                pressed && { opacity: 0.88, transform: [{ scale: 0.985 }] },
              ]}
              onPress={async () => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                await signInWithGoogle();
                triggerExit();
              }}
              accessibilityRole="button"
              accessibilityLabel="Continue with Google"
            >
              <Svg width={18} height={18} viewBox="0 0 24 24" style={{ marginRight: 8 }}>
                <Path
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  fill="#4285F4"
                />
                <Path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <Path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  fill="#FBBC05"
                />
                <Path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  fill="#EA4335"
                />
              </Svg>
              <Text style={styles.googlePillText}>Continue with Google</Text>
            </Pressable>
          </View>

          {/* Footer Live Badge */}
          <Animated.View entering={FadeIn.delay(650)} style={styles.statusBadge}>
            <View style={styles.statusDot} />
            <Text style={styles.statusBadgeText}>new</Text>
            <Text style={styles.statusLabelText}>Observe is now generally available →</Text>
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  fullscreenBackdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#0D0F12", // Deep matte obsidian matching VibeMove
    zIndex: 99999,
  },
  contentContainer: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: Platform.OS === "ios" ? 64 : 48,
    paddingBottom: Platform.OS === "ios" ? 36 : 28,
    justifyContent: "space-around",
    alignItems: "center",
  },
  stageArea: {
    width: "100%",
    height: SVG_SIZE,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    marginVertical: 10,
  },
  ambientAura: {
    position: "absolute",
    width: SVG_SIZE * 0.76,
    height: SVG_SIZE * 0.76,
    borderRadius: (SVG_SIZE * 0.76) / 2,
    backgroundColor: "rgba(255, 94, 58, 0.12)",
  },
  svgWrapper: {
    position: "absolute",
    width: SVG_SIZE,
    height: SVG_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  appIconCard: {
    width: 108,
    height: 108,
    borderRadius: 32,
    backgroundColor: "#15181F",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "#262C36",
    ...Platform.select({
      ios: {
        shadowColor: "#FF5E3A",
        shadowOffset: { width: 0, height: 12 },
        shadowOpacity: 0.18,
        shadowRadius: 28,
      },
      android: {
        elevation: 12,
      },
    }),
  },
  logoContentRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5.5,
    height: 64,
  },
  waveBar: {
    width: 5.5,
    borderRadius: 3,
    backgroundColor: "#FF5E3A", // VibeMove signature coral-orange
  },
  heroSection: {
    width: "100%",
    alignItems: "center",
  },
  heroTitlePrimary: {
    fontFamily: fonts.display,
    fontSize: 34,
    color: "#F8FAFC",
    letterSpacing: -0.9,
    textAlign: "center",
    lineHeight: 40,
  },
  heroTitleSecondary: {
    fontFamily: fonts.display,
    fontSize: 34,
    color: "#F8FAFC",
    letterSpacing: -0.9,
    textAlign: "center",
    lineHeight: 40,
    marginTop: -2,
  },
  heroDescription: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 19,
    color: "#94A3B8",
    textAlign: "center",
    marginTop: 12,
    paddingHorizontal: 8,
  },
  actionRow: {
    width: "100%",
    gap: 12,
    marginTop: 22,
  },
  primaryPillBtn: {
    width: "100%",
    backgroundColor: "#FF5E3A", // VibeMove active coral-orange
    paddingVertical: 14,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#FF5E3A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryPillText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: "#FFFFFF",
  },
  googlePillBtn: {
    width: "100%",
    backgroundColor: "#161920",
    borderWidth: 1,
    borderColor: "#262C36",
    paddingVertical: 13,
    borderRadius: 999,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 2,
  },
  googlePillText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: "#F8FAFC",
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 18,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: "#161A22",
    borderWidth: 1,
    borderColor: "#252B35",
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#10B981",
  },
  statusBadgeText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    color: "#F8FAFC",
  },
  statusLabelText: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: "#94A3B8",
  },
});
