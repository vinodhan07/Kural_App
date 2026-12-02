import React, { useState } from "react";
import {
  View,
  Text,
  Modal,
  StyleSheet,
  Pressable,
  Alert,
  Image,
  ActivityIndicator,
  TextInput,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, fonts, radii, spacing } from "@/theme";
import { useAuth } from "@/context/AuthContext";

interface UserProfileModalProps {
  visible: boolean;
  onClose: () => void;
  reason?: "default" | "credit_limit";
  totalWords?: number;
  initialAuthMethod?: "google" | "email";
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  visible,
  onClose,
  reason = "default",
  totalWords = 0,
  initialAuthMethod = "google",
}) => {
  const {
    user,
    isAuthenticated,
    promptGoogleSignIn,
    sendEmailOtp,
    verifyEmailOtp,
    signOut,
  } = useAuth();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [authMethod, setAuthMethod] = useState<"google" | "email">(initialAuthMethod);
  const [emailInput, setEmailInput] = useState("");
  const [codeInput, setCodeInput] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);

  const handleClose = () => {
    setAuthMethod(initialAuthMethod);
    setCodeSent(false);
    setCodeInput("");
    setDevOtpHint(null);
    onClose();
  };

  const handleGoogleSignIn = async () => {
    setIsSubmitting(true);
    const success = await promptGoogleSignIn();
    setIsSubmitting(false);

    if (success) {
      handleClose();
    }
  };

  const handleSendCode = async () => {
    const trimmed = emailInput.trim();
    if (!trimmed || !trimmed.includes("@")) {
      Alert.alert("Invalid Email", "Please enter a valid email address.");
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await sendEmailOtp(trimmed);
      setCodeSent(true);
      if (__DEV__ && res?.devCode) {
        setDevOtpHint(res.devCode);
        setCodeInput(res.devCode);
      } else {
        setDevOtpHint(null);
        Alert.alert(
          "Verification Code Sent",
          `A 6-digit verification code has been sent to ${trimmed}. Please check your email inbox and enter the code below.`
        );
      }
    } catch (err) {
      Alert.alert("Error", err instanceof Error ? err.message : "Failed to send code.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyCode = async () => {
    const trimmedEmail = emailInput.trim();
    const trimmedCode = codeInput.trim();
    if (!trimmedCode || trimmedCode.length < 6) {
      Alert.alert("Invalid Code", "Please enter the 6-digit verification code.");
      return;
    }

    try {
      setIsSubmitting(true);
      const success = await verifyEmailOtp(trimmedEmail, trimmedCode);
      if (success) {
        handleClose();
      }
    } catch (err) {
      Alert.alert("Verification Failed", err instanceof Error ? err.message : "Invalid code. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignOut = () => {
    Alert.alert(
      "Sign Out",
      "Are you sure you want to sign out? You will be redirected back to the login home screen.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Sign Out",
          style: "destructive",
          onPress: async () => {
            await signOut();
            onClose();
          },
        },
      ]
    );
  };

  const isCreditLimit = reason === "credit_limit" && !isAuthenticated;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheetContainer} onPress={(e) => e.stopPropagation()}>
          {/* Header */}
          <View style={styles.sheetHeader}>
            <View style={styles.sheetHeaderLeft}>
              {isAuthenticated ? (
                user?.avatarUrl ? (
                  <Image source={{ uri: user.avatarUrl }} style={styles.avatarImage} />
                ) : (
                  <View style={[styles.avatarLarge, styles.avatarAuth]}>
                    <Text style={styles.avatarInitial}>
                      {(user?.displayName || user?.email || "U").charAt(0).toUpperCase()}
                    </Text>
                  </View>
                )
              ) : (
                <View style={[styles.avatarLarge, styles.avatarGuest]}>
                  <Ionicons
                    name={isCreditLimit ? "lock-closed" : "sparkles"}
                    size={22}
                    color="#FFFFFF"
                  />
                </View>
              )}

              <View style={{ flex: 1 }}>
                <Text style={styles.sheetTitle}>
                  {isAuthenticated ? user?.displayName || "Voice Member" : "Account & Sign In"}
                </Text>
                <Text style={styles.sheetSubtitle} numberOfLines={1}>
                  {isAuthenticated ? user?.email : "Sign in to access your private voice notes"}
                </Text>
              </View>
            </View>

            <Pressable onPress={handleClose} hitSlop={8} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={colors.textSecondary} />
            </Pressable>
          </View>

          {/* Trial Limit Notice Banner */}
          {isCreditLimit && (
            <View style={styles.limitBanner}>
              <Ionicons name="flash" size={16} color={colors.heroOrange} />
              <Text style={styles.limitBannerText}>
                You have used your 3 free voice notes. Sign in to unlock unlimited AI dictation!
              </Text>
            </View>
          )}

          {/* Authenticated Member View */}
          {isAuthenticated ? (
            <View style={styles.authenticatedContent}>
              {/* Account Stats Grid */}
              <View style={styles.statsCard}>
                <View style={styles.statRow}>
                  <View style={styles.statIconBadge}>
                    <Ionicons name="mic" size={18} color={colors.heroOrange} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.statValue}>{totalWords.toLocaleString()} Words</Text>
                    <Text style={styles.statLabel}>Words Spoken in My Voice</Text>
                  </View>
                </View>

                <View style={styles.statDivider} />

                <View style={styles.statRow}>
                  <View style={[styles.statIconBadge, { backgroundColor: "rgba(16, 185, 129, 0.15)" }]}>
                    <Ionicons name="mail" size={18} color="#10B981" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.statValue} numberOfLines={1}>
                      {user?.email || "Connected Account"}
                    </Text>
                    <Text style={styles.statLabel}>Verified Email Address</Text>
                  </View>
                </View>

                <View style={styles.statDivider} />

                <View style={styles.statRow}>
                  <View style={[styles.statIconBadge, { backgroundColor: "rgba(56, 189, 248, 0.15)" }]}>
                    <Ionicons name="shield-checkmark" size={18} color="#38BDF8" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.statValue}>Unlimited Access</Text>
                    <Text style={styles.statLabel}>Full AI Dictation & Sync</Text>
                  </View>
                </View>
              </View>

              {/* Sign Out Button (Redirects to Login Home) */}
              <Pressable
                style={styles.signOutBtn}
                onPress={handleSignOut}
                accessibilityRole="button"
                accessibilityLabel="Sign out of account"
              >
                <Ionicons name="log-out-outline" size={18} color={colors.danger} />
                <Text style={styles.signOutText}>Sign Out to Home Screen</Text>
              </Pressable>
            </View>
          ) : (
            /* Unauthenticated / Trial Completed View */
            <View style={styles.content}>
              <View style={styles.guestInfoBox}>
                <Text style={styles.guestInfoText}>
                  Sign in with Google or a verification code to create and sync your private notes, tasks, and meeting summaries.
                </Text>
              </View>

              {authMethod === "google" ? (
                <View style={{ gap: spacing.sm }}>
                  {/* Google Sign-In Button */}
                  <Pressable
                    style={[styles.googleBtn, isSubmitting && { opacity: 0.7 }]}
                    onPress={handleGoogleSignIn}
                    disabled={isSubmitting}
                    accessibilityRole="button"
                    accessibilityLabel="Sign in with Google"
                  >
                    {isSubmitting ? (
                      <ActivityIndicator size="small" color="#FF5E3A" />
                    ) : (
                      <>
                        <Ionicons name="logo-google" size={18} color="#EA4335" />
                        <Text style={styles.googleBtnText}>Continue with Google</Text>
                      </>
                    )}
                  </Pressable>

                  {/* Switch to Email Verification Code */}
                  <Pressable
                    style={styles.switchAuthBtn}
                    onPress={() => setAuthMethod("email")}
                    accessibilityRole="button"
                  >
                    <Ionicons name="mail-outline" size={16} color={colors.textSecondary} />
                    <Text style={styles.switchAuthText}>Or sign in with Email Verification Code</Text>
                  </Pressable>
                </View>
              ) : (
                /* Email Verification Code Form */
                <View style={styles.otpForm}>
                  {!codeSent ? (
                    <>
                      <Text style={styles.inputLabel}>Enter your email address</Text>
                      <TextInput
                        style={styles.textInput}
                        placeholder="you@example.com"
                        placeholderTextColor={colors.textTertiary}
                        value={emailInput}
                        onChangeText={setEmailInput}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoCorrect={false}
                      />
                      <Pressable
                        style={[styles.primaryActionBtn, isSubmitting && { opacity: 0.7 }]}
                        onPress={handleSendCode}
                        disabled={isSubmitting}
                      >
                        {isSubmitting ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <Text style={styles.primaryActionBtnText}>Send Verification Code →</Text>
                        )}
                      </Pressable>
                    </>
                  ) : (
                    <>
                      <Text style={styles.inputLabel}>Enter 6-digit code sent to {emailInput}</Text>
                      {__DEV__ && devOtpHint ? (
                        <Text style={[styles.inputLabel, { color: colors.heroOrange }]}>
                          Dev OTP auto-filled: {devOtpHint}
                        </Text>
                      ) : null}
                      <TextInput
                        style={styles.textInput}
                        placeholder="123456"
                        placeholderTextColor={colors.textTertiary}
                        value={codeInput}
                        onChangeText={setCodeInput}
                        keyboardType="number-pad"
                        maxLength={6}
                      />
                      <Pressable
                        style={[styles.primaryActionBtn, isSubmitting && { opacity: 0.7 }]}
                        onPress={handleVerifyCode}
                        disabled={isSubmitting}
                      >
                        {isSubmitting ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <Text style={styles.primaryActionBtnText}>Verify & Sign In →</Text>
                        )}
                      </Pressable>

                      <Pressable
                        style={styles.resendBtn}
                        onPress={handleSendCode}
                        disabled={isSubmitting}
                      >
                        <Text style={styles.resendBtnText}>Resend code</Text>
                      </Pressable>
                    </>
                  )}

                  <Pressable
                    style={styles.switchAuthBtn}
                    onPress={() => {
                      setAuthMethod("google");
                      setCodeSent(false);
                      setCodeInput("");
                    }}
                  >
                    <Text style={styles.switchAuthText}>← Back to Google Sign-In</Text>
                  </Pressable>
                </View>
              )}
            </View>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.75)",
    justifyContent: "flex-end",
  },
  sheetContainer: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    paddingBottom: spacing.xl,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  sheetHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    flex: 1,
  },
  avatarLarge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarImage: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: colors.heroOrange,
  },
  avatarAuth: {
    backgroundColor: colors.heroOrange,
  },
  avatarGuest: {
    backgroundColor: "#D97706",
  },
  avatarInitial: {
    fontSize: 20,
    fontFamily: fonts.display,
    color: "#FFFFFF",
  },
  sheetTitle: {
    fontSize: 18,
    fontFamily: fonts.display,
    color: colors.textPrimary,
  },
  sheetSubtitle: {
    fontSize: 13,
    fontFamily: fonts.body,
    color: colors.textSecondary,
    marginTop: 2,
  },
  closeBtn: {
    padding: spacing.xs,
  },
  limitBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    backgroundColor: "rgba(255, 94, 58, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(255, 94, 58, 0.3)",
    borderRadius: radii.md,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  limitBannerText: {
    fontSize: 12,
    fontFamily: fonts.body,
    color: colors.heroOrange,
    flex: 1,
    lineHeight: 16,
  },
  authenticatedContent: {
    gap: spacing.md,
  },
  statsCard: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  statRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  statIconBadge: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: "rgba(255, 94, 58, 0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  statValue: {
    fontSize: 15,
    fontFamily: fonts.displayMedium,
    color: colors.textPrimary,
  },
  statLabel: {
    fontSize: 12,
    fontFamily: fonts.body,
    color: colors.textSecondary,
  },
  statDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 4,
  },
  signOutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    paddingVertical: 14,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.4)",
    backgroundColor: "rgba(239, 68, 68, 0.08)",
  },
  signOutText: {
    fontSize: 15,
    fontFamily: fonts.bodySemiBold,
    color: colors.danger,
  },
  content: {
    gap: spacing.md,
    paddingTop: spacing.xs,
  },
  guestInfoBox: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.xs,
  },
  guestCreditRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  guestCreditValue: {
    fontSize: 14,
    fontFamily: fonts.displayMedium,
    color: colors.textPrimary,
  },
  guestInfoText: {
    fontSize: 13,
    fontFamily: fonts.body,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  googleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    backgroundColor: "#FFFFFF",
    borderRadius: radii.pill,
    paddingVertical: 14,
  },
  googleBtnText: {
    fontSize: 15,
    fontFamily: fonts.displayMedium,
    color: "#000000",
  },
  switchAuthBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
  },
  switchAuthText: {
    fontSize: 13,
    fontFamily: fonts.bodyMedium,
    color: colors.textSecondary,
  },
  otpForm: {
    gap: spacing.sm,
  },
  inputLabel: {
    fontSize: 13,
    fontFamily: fonts.bodyMedium,
    color: colors.textSecondary,
  },
  textInput: {
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: fonts.body,
    color: colors.textPrimary,
  },
  primaryActionBtn: {
    backgroundColor: colors.heroOrange,
    borderRadius: radii.pill,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryActionBtnText: {
    fontSize: 15,
    fontFamily: fonts.displayMedium,
    color: "#FFFFFF",
  },
  resendBtn: {
    alignItems: "center",
    paddingVertical: 6,
  },
  resendBtnText: {
    fontSize: 13,
    fontFamily: fonts.bodyMedium,
    color: colors.heroOrange,
  },
});
