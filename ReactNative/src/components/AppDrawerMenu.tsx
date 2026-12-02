import React from "react";
import { Modal, View, Text, StyleSheet, Pressable, Image } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/context/AuthContext";
import { colors, fonts, radii, spacing } from "@/theme";
import { FeedbackTab } from "./FeedbackModal";

interface AppDrawerMenuProps {
  visible: boolean;
  onClose: () => void;
  onOpenAccount: () => void;
  onOpenSettings: () => void;
  onOpenFeedback: (tab: FeedbackTab) => void;
}

export const AppDrawerMenu: React.FC<AppDrawerMenuProps> = ({
  visible,
  onClose,
  onOpenAccount,
  onOpenSettings,
  onOpenFeedback,
}) => {
  const { user } = useAuth();
  const initial = (user?.displayName || user?.email || "U").charAt(0).toUpperCase();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.drawerPanel}>
          {/* Top Centered Profile Header Card (Reference Image 4 + VHX Brand Kit) */}
          <Pressable
            style={({ pressed }) => [styles.profileCard, pressed && styles.pressed]}
            onPress={() => {
              onClose();
              onOpenAccount();
            }}
            accessibilityRole="button"
            accessibilityLabel="Open Account"
          >
            {user?.avatarUrl ? (
              <Image source={{ uri: user.avatarUrl }} style={styles.avatarImg} />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarInitial}>{initial}</Text>
              </View>
            )}
            <Text style={styles.profileName} numberOfLines={1}>
              {user?.displayName || "Voice Member"}
            </Text>
            <Text style={styles.profileEmail} numberOfLines={1}>
              {user?.email || "Account"}
            </Text>
          </Pressable>

          <View style={styles.spacer} />

          {/* Bottom-Aligned Menu List (matching Reference Image 4) */}
          <View style={styles.bottomMenu}>
            <Pressable
              style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
              onPress={() => {
                onClose();
                onOpenFeedback("issue");
              }}
              accessibilityRole="button"
              accessibilityLabel="Report an issue"
            >
              <Ionicons name="alert-circle-outline" size={20} color={colors.textSecondary} />
              <Text style={styles.menuLabel}>Report an issue</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
              onPress={() => {
                onClose();
                onOpenFeedback("feedback");
              }}
              accessibilityRole="button"
              accessibilityLabel="Share feedback"
            >
              <Ionicons name="chatbox-ellipses-outline" size={20} color={colors.textSecondary} />
              <Text style={styles.menuLabel}>Share feedback</Text>
            </Pressable>

            <View style={styles.divider} />

            <Pressable
              style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
              onPress={() => {
                onClose();
                onOpenSettings();
              }}
              accessibilityRole="button"
              accessibilityLabel="Settings"
            >
              <Ionicons name="settings-outline" size={20} color={colors.textSecondary} />
              <Text style={styles.menuLabel}>Settings</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
              onPress={() => {
                onClose();
                onOpenAccount();
              }}
              accessibilityRole="button"
              accessibilityLabel="Account"
            >
              <Ionicons name="person-circle-outline" size={20} color={colors.textSecondary} />
              <Text style={styles.menuLabel}>Account</Text>
            </Pressable>
          </View>
        </View>

        <Pressable
          style={styles.backdrop}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close menu"
        />
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "rgba(0, 0, 0, 0.55)",
  },
  drawerPanel: {
    width: "76%",
    maxWidth: 310,
    backgroundColor: colors.bg,
    borderRightWidth: 1,
    borderRightColor: colors.border,
    paddingTop: 52,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xl,
  },
  backdrop: {
    flex: 1,
  },
  profileCard: {
    alignItems: "center",
    paddingVertical: 20,
    paddingHorizontal: 14,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  avatarImg: {
    width: 68,
    height: 68,
    borderRadius: 34,
    marginBottom: 12,
  },
  avatarFallback: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.accentMuted,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  avatarInitial: {
    fontFamily: fonts.display,
    fontSize: 26,
    color: colors.heroOrange,
  },
  profileName: {
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.textPrimary,
  },
  profileEmail: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 3,
  },
  spacer: {
    flex: 1,
  },
  bottomMenu: {
    gap: 2,
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 13,
    paddingHorizontal: 8,
    borderRadius: radii.sm,
  },
  menuLabel: {
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
    color: colors.textPrimary,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 8,
  },
  pressed: {
    opacity: 0.72,
  },
});
