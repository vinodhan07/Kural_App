import React, { useState } from "react";
import {
  View,
  Text,
  Modal,
  StyleSheet,
  Pressable,
  TextInput,
  Alert,
  Platform,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, fonts, radii, spacing } from "@/theme";
import { useAuth } from "@/context/AuthContext";

interface UserProfileModalProps {
  visible: boolean;
  onClose: () => void;
  reason?: "default" | "credit_limit";
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  visible,
  onClose,
  reason = "default",
}) => {
  const {
    user,
    isAuthenticated,
    guestCredits,
    signInWithGoogle,
    requestOtp,
    signInWithOtp,
    signOut,
  } = useAuth();

  const [emailInput, setEmailInput] = useState("");
  const [otpStep, setOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSendOtp = async () => {
    const trimmed = emailInput.trim();
    if (!trimmed || !trimmed.includes("@")) {
      Alert.alert("Invalid Email", "Please enter a valid email address.");
      return;
    }
    setIsSubmitting(true);
    const result = await requestOtp(trimmed);
    setIsSubmitting(false);

    if (result.success) {
      setOtpStep(true);
      if (result.devCode) {
        setOtpCode(result.devCode);
        Alert.alert("Verification Code Sent", `Code: ${result.devCode}`);
      } else {
        Alert.alert("Verification Code Sent", `A 6-digit code was sent to ${trimmed}`);
      }
    } else {
      Alert.alert("Failed", "Unable to send verification code. Please try again.");
    }
  };

  const handleVerifyOtp = async () => {
    if (otpCode.length < 4) {
      Alert.alert("Invalid Code", "Please enter the 6-digit verification code.");
      return;
    }
    setIsSubmitting(true);
    const success = await signInWithOtp(emailInput.trim(), otpCode);
    setIsSubmitting(false);

    if (success) {
      Alert.alert("Success", "Signed in successfully! Your trial notes have been claimed.");
      onClose();
    } else {
      Alert.alert("Verification Failed", "Incorrect or expired verification code.");
    }
  };

  const handleGoogleSignIn = async () => {
    setIsSubmitting(true);
    const success = await signInWithGoogle();
    setIsSubmitting(false);

    if (success) {
      Alert.alert("Welcome!", "Signed in with Google. Unlimited notes unlocked!");
      onClose();
    } else {
      Alert.alert("Sign-In Canceled", "Could not complete Google sign-in.");
    }
  };

  const handleSignOut = () => {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: async () => {
          await signOut();
          onClose();
        },
      },
    ]);
  };

  const isCreditLimit = reason === "credit_limit" && !isAuthenticated;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheetContainer} onPress={(e) => e.stopPropagation()}>
          {/* Header */}
          <View style={styles.sheetHeader}>
            <View style={styles.sheetHeaderLeft}>
              <View
                style={[
                  styles.avatarLarge,
                  isAuthenticated ? styles.avatarAuth : styles.avatarGuest,
                ]}
              >
                <Ionicons
                  name={isAuthenticated ? "person" : "sparkles"}
                  size={22}
                  color="#FFFFFF"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.sheetTitle}>
                  {isAuthenticated
                    ? user?.displayName || "My Voice Member"
                    : isCreditLimit
                    ? "Free Trial Completed"
                    : "Account & Cloud Sync"}
                </Text>
                <Text style={styles.sheetSubtitle} numberOfLines={1}>
                  {isAuthenticated
                    ? user?.email
                    : isCreditLimit
                    ? "Unlock unlimited AI dictation & tasks"
                    : `Guest Mode · ${guestCredits} free notes remaining`}
                </Text>
              </View>
            </View>
            <Pressable onPress={onClose} hitSlop={8} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={colors.textSecondary} />
            </Pressable>
          </View>

          {/* Special Credit Exhaustion Alert Banner */}
          {isCreditLimit && (
            <View style={styles.limitBanner}>
              <Ionicons name="flash" size={16} color={colors.heroOrange} />
              <Text style={styles.limitBannerText}>
                You have used your 3 free voice notes. Sign in to keep creating without limits!
              </Text>
            </View>
          )}

          {/* Authenticated Member View */}
          {isAuthenticated ? (
            <View style={styles.authenticatedContent}>
              <View style={styles.statusRow}>
                <View style={styles.activeDot} />
                <Text style={styles.statusLabel}>Cloud Sync & Backup Active</Text>
              </View>

              <View style={styles.infoBox}>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Account Type</Text>
                  <Text style={styles.infoValue}>Unlimited Voice Member</Text>
                </View>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Sign-in Provider</Text>
                  <Text style={styles.infoValue}>
                    {user?.provider === "google" ? "Google Account" : "Email OTP"}
                  </Text>
                </View>
              </View>

              <Pressable
                style={styles.signOutBtn}
                onPress={handleSignOut}
                accessibilityRole="button"
              >
                <Ionicons name="log-out-outline" size={17} color={colors.danger} />
                <Text style={styles.signOutText}>Sign Out</Text>
              </Pressable>
            </View>
          ) : (
            /* Unauthenticated Guest Sign-in Form */
            <View style={styles.content}>
              <Pressable
                style={styles.googleBtn}
                onPress={handleGoogleSignIn}
                disabled={isSubmitting}
                accessibilityRole="button"
                accessibilityLabel="Continue with Google"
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

              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>or continue with email</Text>
                <View style={styles.dividerLine} />
              </View>

              {!otpStep ? (
                <View style={styles.otpInputGroup}>
                  <TextInput
                    style={styles.input}
                    placeholder="Enter email address"
                    placeholderTextColor={colors.textTertiary}
                    value={emailInput}
                    onChangeText={setEmailInput}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    editable={!isSubmitting}
                  />
                  <Pressable
                    style={[styles.submitBtn, isSubmitting && { opacity: 0.6 }]}
                    onPress={handleSendOtp}
                    disabled={isSubmitting}
                    accessibilityRole="button"
                  >
                    {isSubmitting ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.submitBtnText}>Send Code</Text>
                    )}
                  </Pressable>
                </View>
              ) : (
                <View style={styles.otpInputGroup}>
                  <TextInput
                    style={styles.input}
                    placeholder="Enter 6-digit code"
                    placeholderTextColor={colors.textTertiary}
                    value={otpCode}
                    onChangeText={setOtpCode}
                    keyboardType="number-pad"
                    maxLength={6}
                    editable={!isSubmitting}
                  />
                  <Pressable
                    style={[styles.submitBtn, isSubmitting && { opacity: 0.6 }]}
                    onPress={handleVerifyOtp}
                    disabled={isSubmitting}
                    accessibilityRole="button"
                  >
                    {isSubmitting ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.submitBtnText}>Verify</Text>
                    )}
                  </Pressable>
                </View>
              )}

              <View style={styles.securityNote}>
                <Ionicons name="shield-checkmark-outline" size={14} color={colors.heroGreen} />
                <Text style={styles.securityNoteText}>
                  All existing notes are automatically claimed upon login.
                </Text>
              </View>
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
    backgroundColor: "rgba(0, 0, 0, 0.65)",
    justifyContent: "flex-end",
  },
  sheetContainer: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingBottom: Platform.OS === "ios" ? 36 : 24,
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
    gap: 12,
    flex: 1,
  },
  avatarLarge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarAuth: {
    backgroundColor: colors.heroOrange,
  },
  avatarGuest: {
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  sheetTitle: {
    fontFamily: fonts.displayMedium,
    fontSize: 16,
    color: colors.textPrimary,
  },
  sheetSubtitle: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surfaceRaised,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
  limitBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(255, 94, 58, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(255, 94, 58, 0.3)",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: radii.md,
    marginBottom: spacing.md,
  },
  limitBannerText: {
    flex: 1,
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: "#F8FAFC",
    lineHeight: 17,
  },
  content: {
    gap: spacing.sm,
    marginTop: 4,
  },
  googleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingVertical: 12,
  },
  googleBtnText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: colors.textPrimary,
    fontWeight: "600",
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: spacing.xs,
    gap: 8,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  dividerText: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.textTertiary,
  },
  otpInputGroup: {
    flexDirection: "row",
    gap: 8,
  },
  input: {
    flex: 1,
    height: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textPrimary,
    backgroundColor: colors.surfaceRaised,
  },
  submitBtn: {
    backgroundColor: colors.heroOrange,
    borderRadius: radii.md,
    paddingHorizontal: 16,
    justifyContent: "center",
    alignItems: "center",
    minWidth: 80,
  },
  submitBtnText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: "#FFFFFF",
    fontWeight: "600",
  },
  securityNote: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: spacing.xs,
  },
  securityNoteText: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.textTertiary,
  },
  authenticatedContent: {
    gap: spacing.md,
    marginTop: 4,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(16, 185, 129, 0.12)",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.25)",
  },
  activeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.heroGreen,
  },
  statusLabel: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: colors.heroGreen,
  },
  infoBox: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  infoLabel: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textSecondary,
  },
  infoValue: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    color: colors.textPrimary,
  },
  signOutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.3)",
    borderRadius: radii.md,
    paddingVertical: 10,
    marginTop: 4,
  },
  signOutText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.danger,
    fontWeight: "600",
  },
});
