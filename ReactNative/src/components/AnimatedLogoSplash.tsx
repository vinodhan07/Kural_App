import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Platform,
  ScrollView,
  useWindowDimensions,
} from "react-native";
import Svg, { Line, Circle, G } from "react-native-svg";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withRepeat,
  withSequence,
  withDelay,
  Easing,
  FadeInDown,
  runOnJS,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { fonts } from "@/theme";
import { TextAnimate } from "@/components/TextAnimate";
import { useAuth } from "@/context/AuthContext";
import { UserProfileModal } from "@/components/UserProfileModal";

interface AnimatedLogoSplashProps {
  onFinish?: () => void;
  durationMs?: number;
}

// Organic AI speech waveform bar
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

// Generates the radial constellation rays and connected neural nodes
function generateConstellationData(svgSize: number) {
  const NUM_SPOKES = 40;
  const center = svgSize / 2;
  const spokes = [];
  const nodes = [];
  const crossLinks = [];

  for (let i = 0; i < NUM_SPOKES; i++) {
    const angle = (i / NUM_SPOKES) * 2 * Math.PI + (Math.sin(i * 3.7) * 0.05);
    const innerRadius = 44; // Hidden under 88px center emblem
    const outerRadius = (svgSize * 0.32) + Math.abs(Math.sin(i * 1.8 + 0.4)) * (svgSize * 0.16);

    const x1 = center + Math.cos(angle) * innerRadius;
    const y1 = center + Math.sin(angle) * innerRadius;
    const x2 = center + Math.cos(angle) * outerRadius;
    const y2 = center + Math.sin(angle) * outerRadius;

    spokes.push({ id: `spoke-${i}`, x1, y1, x2, y2 });

    const nodeR = 1.4 + (i % 3 === 0 ? 1.4 : 0);
    nodes.push({
      id: `node-${i}`,
      cx: x2,
      cy: y2,
      r: nodeR,
      opacity: 0.65 + (i % 4) * 0.08,
    });

    if (i % 2 === 0) {
      const midR = innerRadius + (outerRadius - innerRadius) * (0.45 + (i % 5) * 0.08);
      const mx = center + Math.cos(angle) * midR;
      const my = center + Math.sin(angle) * midR;
      nodes.push({
        id: `mid-node-${i}`,
        cx: mx,
        cy: my,
        r: 1.5,
        opacity: 0.5,
      });
    }

    if (i > 0 && i % 3 === 0) {
      const prevAngle = ((i - 1) / NUM_SPOKES) * 2 * Math.PI;
      const prevR = (svgSize * 0.32) + Math.abs(Math.sin((i - 1) * 1.8)) * (svgSize * 0.1);
      const px = center + Math.cos(prevAngle) * prevR;
      const py = center + Math.sin(prevAngle) * prevR;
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

  const { width, height } = useWindowDimensions();
  const [hasExited, setHasExited] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const { promptGoogleSignIn, signInWithGoogle, isAuthenticated, guestCreditsRemaining, enterGuestMode } = useAuth();

  // Dynamically bound SVG size to never exceed 32% of viewport height or 280px
  const svgSize = Math.max(180, Math.min(width * 0.72, height * 0.32, 280));

  const constellation = useMemo(() => generateConstellationData(svgSize), [svgSize]);

  const containerScale = useSharedValue(1);
  const containerOpacity = useSharedValue(1);

  const cardScale = useSharedValue(0.75);
  const cardTranslateY = useSharedValue(22);
  const cardOpacity = useSharedValue(0);
  const cardFloatY = useSharedValue(0);

  const logoMarkOpacity = useSharedValue(0);
  const logoMarkScale = useSharedValue(0.65);

  const constellationScale = useSharedValue(0.08);
  const constellationOpacity = useSharedValue(0);
  const constellationPulse = useSharedValue(1);
  const auraScale = useSharedValue(0.3);
  const auraOpacity = useSharedValue(0);

  const triggerExit = () => {
    if (hasExited) return;
    setHasExited(true);
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    containerScale.value = withTiming(1.04, { duration: 320, easing: Easing.out(Easing.quad) });
    containerOpacity.value = withTiming(0, { duration: 300, easing: Easing.out(Easing.quad) }, (finished) => {
      if (finished && onFinish) {
        runOnJS(onFinish)();
      }
    });
  };

  useEffect(() => {
    cardOpacity.value = withTiming(1, { duration: 380 });
    cardScale.value = withSpring(1, { damping: 14, stiffness: 125, mass: 0.9 });
    cardTranslateY.value = withSpring(0, { damping: 14, stiffness: 125, mass: 0.9 });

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

    logoMarkOpacity.value = withDelay(480, withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) }));
    logoMarkScale.value = withDelay(480, withSpring(1, { damping: 13, stiffness: 140 }));

    constellationScale.value = withDelay(
      960,
      withSpring(1, { damping: 11, stiffness: 115, mass: 0.85 })
    );
    constellationOpacity.value = withDelay(960, withTiming(1, { duration: 320 }));
    auraScale.value = withDelay(960, withSpring(1, { damping: 12, stiffness: 120 }));
    auraOpacity.value = withDelay(960, withTiming(0.4, { duration: 500 }));

    constellationPulse.value = withDelay(
      1800,
      withRepeat(
        withSequence(
          withTiming(1.03, { duration: 2400, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.97, { duration: 2400, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        true
      )
    );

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

  useEffect(() => {
    if (!isAuthenticated) return;
    const id = setTimeout(() => {
      triggerExit();
    }, 0);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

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
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <Animated.View style={[styles.contentContainer, animatedContainerStyle]}>
          {/* Central Stage: Radial Constellation Network + Emblem */}
          <View style={[styles.stageArea, { height: svgSize, width: svgSize }]}>
            <Animated.View
              style={[
                styles.ambientAura,
                animatedAuraStyle,
                { width: svgSize * 0.75, height: svgSize * 0.75, borderRadius: (svgSize * 0.75) / 2 },
              ]}
            />

            <Animated.View style={[styles.svgWrapper, animatedConstellationStyle, { width: svgSize, height: svgSize }]}>
              <Svg width={svgSize} height={svgSize} viewBox={`0 0 ${svgSize} ${svgSize}`}>
                <G stroke="#222834" strokeWidth="0.8" opacity="0.65">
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

                <G stroke="#333D4D" strokeWidth="0.9" opacity="0.8">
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

            {/* Central App Emblem Card */}
            <Animated.View style={[styles.appIconCard, animatedCardStyle]}>
              <Animated.View style={[styles.logoContentRow, animatedLogoStyle]}>
                <DynamicWaveBar baseHeight={12} maxHeight={28} delayMs={40} />
                <DynamicWaveBar baseHeight={22} maxHeight={42} delayMs={110} />
                <DynamicWaveBar baseHeight={15} maxHeight={32} delayMs={180} />
                <DynamicWaveBar baseHeight={25} maxHeight={46} delayMs={70} />
                <DynamicWaveBar baseHeight={10} maxHeight={22} delayMs={150} />
              </Animated.View>
            </Animated.View>
          </View>

          {/* Hero Section */}
          <Animated.View
            entering={FadeInDown.delay(950).springify().damping(15).mass(0.9)}
            style={styles.heroSection}
          >
            <TextAnimate
              animation="blurInUp"
              by="character"
              delay={800}
              style={styles.heroTitlePrimary}
            >
              KURAL
            </TextAnimate>

            <TextAnimate
              animation="typing"
              delay={1200}
              style={styles.heroDescription}
              containerStyle={{ minHeight: 40, marginTop: 10, paddingHorizontal: 12 }}
            >
              Capture, structure, and execute your thoughts in real time with local-first voice AI.
            </TextAnimate>

            {/* Action Buttons (Login Required) */}
            <View style={styles.actionRow}>
              <Pressable
                style={({ pressed }) => [
                  styles.primaryPillBtn,
                  pressed && { opacity: 0.9, transform: [{ scale: 0.985 }] },
                ]}
                onPress={async () => {
                  if (Platform.OS !== "web") {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }
                  const success = await promptGoogleSignIn();
                  if (success) {
                    triggerExit();
                  }
                }}
                accessibilityRole="button"
                accessibilityLabel="Continue with Google"
              >
                <Text style={styles.primaryPillText}>Continue with Google</Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.emailTextBtn,
                  pressed && { opacity: 0.7 },
                ]}
                onPress={() => {
                  if (Platform.OS !== "web") {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }
                  setShowAuthModal(true);
                }}
                accessibilityRole="button"
                accessibilityLabel="Sign in with Email"
              >
                <Text style={styles.emailTextBtnLabel}>Sign in with email code →</Text>
              </Pressable>

              {guestCreditsRemaining > 0 && (
                <Pressable
                  style={({ pressed }) => [
                    styles.emailTextBtn,
                    pressed && { opacity: 0.7 },
                  ]}
                  onPress={() => {
                    if (Platform.OS !== "web") {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    }
                    enterGuestMode();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Try free guest notes"
                >
                  <Text style={[styles.emailTextBtnLabel, { color: "#0D0F12" }]}>
                    Try {guestCreditsRemaining} Free {guestCreditsRemaining === 1 ? "Note" : "Notes"} (Guest) →
                  </Text>
                </Pressable>
              )}

              {__DEV__ && Platform.OS !== "web" && (
                <Pressable
                  style={({ pressed }) => [
                    styles.emailTextBtn,
                    pressed && { opacity: 0.7 },
                  ]}
                  onPress={async () => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    const ok = await signInWithGoogle(undefined, {
                      id: "dev_expo_go_user",
                      email: "dev@kural.local",
                      displayName: "Dev Tester",
                      avatarUrl: null,
                    });
                    if (ok) {
                      triggerExit();
                    }
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Dev Quick Sign-In for Expo Go"
                >
                  <Text style={[styles.emailTextBtnLabel, { color: "#FF7A00" }]}>
                    Dev Quick Sign-In (Expo Go)
                  </Text>
                </Pressable>
              )}

              <View style={styles.poweredByRow}>
                <Text style={styles.poweredByText}>Powered by </Text>
                <Text style={styles.poweredByBrand}>VHX</Text>
              </View>
            </View>
          </Animated.View>
        </Animated.View>
      </ScrollView>

      <UserProfileModal
        visible={showAuthModal}
        initialAuthMethod="email"
        onClose={() => setShowAuthModal(false)}
      />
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
    backgroundColor: "#F2F7F4",
    zIndex: 99999,
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: Platform.OS === "ios" ? 48 : 32,
    paddingHorizontal: 24,
  },
  contentContainer: {
    width: "100%",
    maxWidth: 380,
    alignItems: "center",
    justifyContent: "center",
  },
  stageArea: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    marginVertical: 8,
  },
  ambientAura: {
    position: "absolute",
    backgroundColor: "rgba(255, 94, 58, 0.12)",
  },
  svgWrapper: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  appIconCard: {
    width: 88,
    height: 88,
    borderRadius: 26,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "#DCE7E0",
    ...Platform.select({
      ios: {
        shadowColor: "#FF7A00",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.16,
        shadowRadius: 20,
      },
      android: {
        elevation: 8,
      },
      default: {
        boxShadow: "0 10px 24px rgba(255, 122, 0, 0.14)",
      },
    }),
  },
  logoContentRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    height: 52,
  },
  waveBar: {
    width: 4.5,
    borderRadius: 2.5,
    backgroundColor: "#FF7A00",
  },
  heroSection: {
    width: "100%",
    alignItems: "center",
    marginTop: 8,
  },
  heroTitlePrimary: {
    fontFamily: fonts.display,
    fontSize: 32,
    color: "#FF7A00",
    letterSpacing: 1.4,
    textAlign: "center",
    lineHeight: 38,
  },
  heroDescription: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 19,
    color: "#4B5563",
    textAlign: "center",
    marginTop: 8,
    paddingHorizontal: 12,
  },
  actionRow: {
    width: "100%",
    gap: 10,
    marginTop: 20,
  },
  primaryPillBtn: {
    width: "100%",
    backgroundColor: "#FF7A00",
    paddingVertical: 13,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      ios: {
        shadowColor: "#FF7A00",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
      },
      android: {
        elevation: 4,
      },
      default: {
        boxShadow: "0 4px 12px rgba(255, 122, 0, 0.28)",
      },
    }),
  },
  primaryPillText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: "#FFFFFF",
    letterSpacing: -0.2,
  },
  googlePillBtn: {
    width: "100%",
    backgroundColor: "#161920",
    borderWidth: 1,
    borderColor: "#262C36",
    paddingVertical: 12,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 6,
      },
      android: {
        elevation: 2,
      },
      default: {
        boxShadow: "0 2px 8px rgba(0, 0, 0, 0.2)",
      },
    }),
  },
  googlePillText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: "#F8FAFC",
    letterSpacing: -0.2,
  },
  emailTextBtn: {
    marginTop: 10,
    paddingVertical: 8,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  emailTextBtnLabel: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: "#94A3B8",
    letterSpacing: 0.1,
  },
  poweredByRow: {
    marginTop: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  poweredByText: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: "#64748B",
  },
  poweredByBrand: {
    fontFamily: fonts.display,
    fontSize: 12,
    color: "#FF7A00",
    letterSpacing: 0.8,
  },
});
