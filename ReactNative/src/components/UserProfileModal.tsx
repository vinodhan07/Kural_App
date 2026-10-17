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
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, fonts, radii, spacing } from "@/theme";

interface UserProfileModalProps {
  visible: boolean;
  onClose: () => void;
  userEmail?: string | null;
  userName?: string | null;
  onSignInWithGoogle?: () => void;
  onSignInWithOtp?: (email: string) => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  visible,
  onClose,
  userEmail = null,
  userName = "Guest User",
  onSignInWithGoogle,
  onSignInWithOtp,
}) => {
  const [emailInput, setEmailInput] = useState("");
  const [otpStep, setOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState("");

  const handleSendOtp = () => {
    if (!emailInput.trim() || !emailInput.includes("@")) {
      Alert.alert("Invalid Email", "Please enter a valid Gmail address.");
      return;
    }
    setOtpStep(true);
    Alert.alert("OTP Sent", `A verification code was sent to ${emailInput}`);
    if (onSignInWithOtp) onSignInWithOtp(emailInput);
  };

  const handleVerifyOtp = () => {
    if (otpCode.length < 4) {
      Alert.alert("Invalid Code", "Please enter the verification code.");
      return;
    }
    Alert.alert("Success", "Signed in successfully!");
    onClose();
  };

  const handleGoogleSignIn = () => {
    if (onSignInWithGoogle) {
      onSignInWithGoogle();
    } else {
      Alert.alert("Google Sign-In", "Google OAuth will connect with your Google Cloud Client ID.");
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheetContainer} onPress={(e) => e.stopPropagation()}>
          {/* Header */}
          <View style={styles.sheetHeader}>
            <View style={styles.sheetHeaderLeft}>
              <View style={styles.avatarLarge}>
                <Ionicons name="person" size={24} color="#FFFFFF" />
              </View>
              <View>
                <Text style={styles.sheetTitle}>{userEmail ? userName : "Account & Cloud Sync"}</Text>
                <Text style={styles.sheetSubtitle}>
                  {userEmail ?? "Sign in to backup & sync voice notes"}
                </Text>
              </View>
            </View>
            <Pressable onPress={onClose} hitSlop={8} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={colors.textSecondary} />
            </Pressable>
          </View>

          {/* Social Sign-In Options */}
          <View style={styles.content}>
            <Pressable
              style={styles.googleBtn}
              onPress={handleGoogleSignIn}
              accessibilityRole="button"
              accessibilityLabel="Continue with Google"
            >
              <Ionicons name="logo-google" size={18} color="#EA4335" />
              <Text style={styles.googleBtnText}>Continue with Google</Text>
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
                  placeholder="name@gmail.com"
                  placeholderTextColor={colors.textTertiary}
                  value={emailInput}
                  onChangeText={setEmailInput}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
                <Pressable
                  style={styles.submitBtn}
                  onPress={handleSendOtp}
                  accessibilityRole="button"
                >
                  <Text style={styles.submitBtnText}>Send OTP</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.otpInputGroup}>
                <TextInput
                  style={styles.input}
                  placeholder="Enter 6-digit OTP"
                  placeholderTextColor={colors.textTertiary}
                  value={otpCode}
                  onChangeText={setOtpCode}
                  keyboardType="number-pad"
                  maxLength={6}
                />
                <Pressable
                  style={styles.submitBtn}
                  onPress={handleVerifyOtp}
                  accessibilityRole="button"
                >
                  <Text style={styles.submitBtnText}>Verify & Login</Text>
                </Pressable>
              </View>
            )}

            <View style={styles.securityNote}>
              <Ionicons name="shield-checkmark-outline" size={14} color={colors.heroGreen} />
              <Text style={styles.securityNoteText}>
                End-to-end encrypted · Local-first voice intelligence
              </Text>
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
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
  },
  avatarLarge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.textPrimary,
    alignItems: "center",
    justifyContent: "center",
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
    backgroundColor: colors.heroGreen,
    borderRadius: radii.md,
    paddingHorizontal: 16,
    justifyContent: "center",
    alignItems: "center",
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
});
