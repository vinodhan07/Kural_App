import React, { useEffect, useState } from "react";
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Pressable,
  Image,
  Alert,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Linking,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/context/AuthContext";
import { getBackendBaseUrl } from "@/services/apiConfig";
import { confirm } from "@/utils/confirm";
import { colors, fonts, radii, spacing } from "@/theme";

interface AccountModalProps {
  visible: boolean;
  onClose: () => void;
  totalWords: number;
  wpm: number;
}

function formatWords(count: number): string {
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1)}k`;
  }
  return String(count);
}

export const AccountModal: React.FC<AccountModalProps> = ({
  visible,
  onClose,
  totalWords,
  wpm,
}) => {
  const { user, signOut, deleteAccount, exitGuestMode, updateProfileName, fetchAccountStats } = useAuth();
  const [isDeleting, setIsDeleting] = useState(false);
  const [daysUsed, setDaysUsed] = useState(1);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      fetchAccountStats().then((s) => setDaysUsed(s.daysUsed));
    }
  }, [visible, fetchAccountStats]);

  const initial = (user?.displayName || user?.email || "U").charAt(0).toUpperCase();
  const wph = Math.max(0, Math.round(wpm * 60));

  function openEditProfile() {
    const parts = (user?.displayName || "").trim().split(/\s+/);
    setFirstName(parts[0] || "");
    setLastName(parts.slice(1).join(" "));
    setEditModalVisible(true);
  }

  async function handleSaveName() {
    if (!firstName.trim()) {
      Alert.alert("Required", "Please enter your first name.");
      return;
    }
    setIsSaving(true);
    const ok = await updateProfileName(firstName.trim(), lastName.trim());
    setIsSaving(false);
    if (ok) {
      setEditModalVisible(false);
    }
  }

  async function handleSignOut() {
    await signOut();
    onClose();
  }

  function handleSignIn() {
    onClose();
    exitGuestMode();
  }

  async function handleDeleteAccount() {
    const confirmed = await confirm({
      title: "Delete account?",
      message:
        "This permanently deletes your account, synced notes, and the notes and recordings on this phone. It cannot be undone.",
      confirmLabel: "Delete account",
      cancelLabel: "Cancel",
      destructive: true,
    });
    if (!confirmed) return;
    setIsDeleting(true);
    const deleted = await deleteAccount();
    setIsDeleting(false);
    if (deleted) {
      onClose();
    } else {
      Alert.alert(
        "Could not delete account",
        "Nothing was removed from this phone. Check your connection and try again."
      );
    }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable
            onPress={onClose}
            hitSlop={8}
            style={styles.backBtn}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
          </Pressable>
          <Text style={styles.headerTitle}>Account</Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* Tappable User Profile & Stats Card -> Opens Edit Name Popup */}
          <Pressable
            style={({ pressed }) => [styles.profileCard, pressed && { opacity: 0.9 }]}
            onPress={openEditProfile}
            disabled={!user}
            accessibilityRole="button"
            accessibilityLabel="Edit profile name"
          >
            {user && (
              <View style={styles.editBadge}>
                <Ionicons name="pencil" size={13} color={colors.heroOrange} />
                <Text style={styles.editBadgeText}>Edit</Text>
              </View>
            )}

            {user?.avatarUrl ? (
              <Image source={{ uri: user.avatarUrl }} style={styles.avatarImg} />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarInitial}>{initial}</Text>
              </View>
            )}

            <Text style={styles.displayName}>{user ? user.displayName || "Voice Member" : "Guest"}</Text>
            <Text style={styles.email}>{user?.email || ""}</Text>

            <View style={styles.statsRow}>
              <Text style={styles.statText}>🔥 {daysUsed} {daysUsed === 1 ? "day" : "days"}</Text>
              <Text style={styles.statDot}>·</Text>
              <Text style={styles.statText}>🚀 {formatWords(totalWords)} words</Text>
              <Text style={styles.statDot}>·</Text>
              <Text style={styles.statText}>🏆 {wph} WPH</Text>
            </View>
          </Pressable>

          {/* Info Links Card */}
          <View style={styles.linksCard}>
            <Pressable
              style={styles.linkRow}
              onPress={async () => {
                const url = `${getBackendBaseUrl()}/privacy`;
                try {
                  await Linking.openURL(url);
                } catch {
                  Alert.alert(
                    "Privacy Policy",
                    `View our Privacy Policy anytime at ${url}`
                  );
                }
              }}
              accessibilityRole="button"
              accessibilityLabel="View privacy policy"
            >
              <Text style={styles.linkText}>View privacy policy</Text>
              <Ionicons name="open-outline" size={18} color={colors.textSecondary} />
            </Pressable>

            <View style={styles.divider} />

            <Pressable
              style={styles.linkRow}
              onPress={() =>
                Alert.alert(
                  "How to use KURAL",
                  "1. Tap the microphone capsule to speak in Tamil, English, or Tanglish.\n2. Switch session modes (Clean, Tasks, Meeting, Learning) anytime.\n3. Change your preferred language or storage policy in Settings."
                )
              }
              accessibilityRole="button"
              accessibilityLabel="How to use KURAL"
            >
              <Text style={styles.linkText}>How to use KURAL</Text>
              <Ionicons name="open-outline" size={18} color={colors.textSecondary} />
            </Pressable>
          </View>

          {user ? (
            <>
              <Pressable
                style={({ pressed }) => [styles.signOutCard, pressed && { opacity: 0.75 }]}
                onPress={handleSignOut}
                accessibilityRole="button"
                accessibilityLabel="Sign out"
              >
                <Text style={styles.signOutText}>Sign out</Text>
                <Ionicons name="log-out-outline" size={18} color={colors.danger} />
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.signOutCard,
                  styles.accountActionSpacing,
                  (pressed || isDeleting) && { opacity: 0.75 },
                ]}
                onPress={handleDeleteAccount}
                disabled={isDeleting}
                accessibilityRole="button"
                accessibilityLabel="Delete account"
              >
                <Text style={styles.signOutText}>
                  {isDeleting ? "Deleting account..." : "Delete account"}
                </Text>
                <Ionicons name="trash-outline" size={18} color={colors.danger} />
              </Pressable>
            </>
          ) : (
            <Pressable
              style={({ pressed }) => [styles.signOutCard, pressed && { opacity: 0.75 }]}
              onPress={handleSignIn}
              accessibilityRole="button"
              accessibilityLabel="Sign in"
            >
              <Text style={styles.linkText}>Sign in to sync and keep dictating</Text>
              <Ionicons name="log-in-outline" size={18} color={colors.heroOrange} />
            </Pressable>
          )}
        </ScrollView>

        {/* Edit First & Last Name Popup */}
        <Modal
          visible={editModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setEditModalVisible(false)}
        >
          <View style={styles.popupOverlay}>
            <View style={styles.popupCard}>
              <Text style={styles.popupTitle}>Edit Profile Name</Text>
              <Text style={styles.popupSubtitle}>
                Changes are saved directly to your account database.
              </Text>

              <Text style={styles.inputLabel}>First Name</Text>
              <TextInput
                style={styles.input}
                value={firstName}
                onChangeText={setFirstName}
                placeholder="First name"
                placeholderTextColor={colors.textTertiary}
              />

              <Text style={styles.inputLabel}>Last Name</Text>
              <TextInput
                style={styles.input}
                value={lastName}
                onChangeText={setLastName}
                placeholder="Last name"
                placeholderTextColor={colors.textTertiary}
              />

              <View style={styles.popupActions}>
                <Pressable
                  style={styles.cancelBtn}
                  onPress={() => setEditModalVisible(false)}
                  disabled={isSaving}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </Pressable>

                <Pressable
                  style={styles.saveBtn}
                  onPress={handleSaveName}
                  disabled={isSaving}
                >
                  {isSaving ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.saveBtnText}>Save</Text>
                  )}
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingTop: 48,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.textPrimary,
  },
  headerSpacer: {
    width: 36,
  },
  scrollContent: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  profileCard: {
    position: "relative",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
  },
  editBadge: {
    position: "absolute",
    top: 12,
    right: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.accentMuted,
  },
  editBadgeText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    color: colors.heroOrange,
  },
  avatarImg: {
    width: 84,
    height: 84,
    borderRadius: 42,
    marginBottom: 14,
  },
  avatarFallback: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.accentMuted,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  avatarInitial: {
    fontFamily: fonts.display,
    fontSize: 32,
    color: colors.heroOrange,
  },
  displayName: {
    fontFamily: fonts.display,
    fontSize: 20,
    color: colors.textPrimary,
  },
  email: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 4,
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
    marginTop: 14,
  },
  statText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    color: colors.heroOrange,
  },
  statDot: {
    color: colors.textTertiary,
    fontSize: 14,
  },
  linksCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
  },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
    paddingHorizontal: spacing.md,
  },
  linkText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
    color: colors.textPrimary,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderSubtle,
  },
  signOutCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 16,
    paddingHorizontal: spacing.md,
  },
  accountActionSpacing: {
    marginTop: spacing.md,
  },
  signOutText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.danger,
  },
  popupOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
  },
  popupCard: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  popupTitle: {
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.textPrimary,
  },
  popupSubtitle: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 4,
    marginBottom: spacing.md,
  },
  inputLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    color: colors.heroOrange,
    marginBottom: 4,
    marginTop: 8,
  },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.textPrimary,
    fontFamily: fonts.body,
    fontSize: 15,
  },
  popupActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: spacing.lg,
  },
  cancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: radii.md,
  },
  cancelBtnText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: colors.textSecondary,
  },
  saveBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: radii.md,
    backgroundColor: colors.heroOrange,
    minWidth: 80,
    alignItems: "center",
  },
  saveBtnText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: "#FFFFFF",
  },
});
