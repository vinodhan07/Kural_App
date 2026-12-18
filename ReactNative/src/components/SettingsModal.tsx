import React, { useEffect, useState } from "react";
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Pressable,
  Switch,
  ScrollView,
  Alert,
} from "react-native";
import Constants from "expo-constants";
import { Ionicons } from "@expo/vector-icons";
import { requestRecordingPermissionsAsync } from "expo-audio";
import {
  AppSettings,
  getAppSettings,
  LANGUAGE_OPTIONS,
  LocalStoragePolicy,
  PreferredLanguage,
  saveAppSettings,
  STORAGE_POLICY_OPTIONS,
} from "@/services/settingsStorage";
import { clearUserNotes, purgeExpiredNotes } from "@/services/noteStorage";
import {
  canDrawAndroidOverlays,
  isNativeOverlaySupported,
  requestAndroidOverlayPermission,
  startAndroidOverlay,
  stopAndroidOverlay,
} from "@/services/androidOverlay";
import { useAuth } from "@/context/AuthContext";
import { colors, fonts, radii, spacing } from "@/theme";

interface SettingsModalProps {
  visible: boolean;
  onClose: () => void;
  onStoragePolicyApplied?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  visible,
  onClose,
  onStoragePolicyApplied,
}) => {
  const { user } = useAuth();
  const [settings, setSettings] = useState<AppSettings>({
    language: "auto",
    improveModel: true,
    localStoragePolicy: "keep",
    cloudSyncEnabled: true,
    floatingBubbleEnabled: true,
  });
  const [showLanguagePicker, setShowLanguagePicker] = useState(false);
  const [showStoragePicker, setShowStoragePicker] = useState(false);

  useEffect(() => {
    if (visible) {
      getAppSettings().then(setSettings);
    }
  }, [visible]);

  const currentLangLabel =
    LANGUAGE_OPTIONS.find((l) => l.id === settings.language)?.label ?? "Auto (Tamil + English)";
  const currentStorageLabel =
    STORAGE_POLICY_OPTIONS.find((s) => s.id === settings.localStoragePolicy)?.label ?? "Keep stored";
  const appVersion = Constants.expoConfig?.version ?? "1.5.0";

  async function handleSelectLanguage(language: PreferredLanguage) {
    const updated = await saveAppSettings({ language });
    setSettings(updated);
    setShowLanguagePicker(false);
  }

  async function handleToggleImproveModel(value: boolean) {
    const updated = await saveAppSettings({ improveModel: value });
    setSettings(updated);
  }

  async function handleToggleCloudSync(value: boolean) {
    const updated = await saveAppSettings({ cloudSyncEnabled: value });
    setSettings(updated);
  }

  async function handleToggleFloatingBubble(value: boolean) {
    if (isNativeOverlaySupported() && value) {
      const { granted } = await requestRecordingPermissionsAsync();
      if (!granted) {
        Alert.alert(
          "Microphone Permission Required",
          "Please allow microphone access before enabling the cross-app Floating Transcriber Bubble."
        );
        return;
      }
    }

    const updated = await saveAppSettings({ floatingBubbleEnabled: value });
    setSettings(updated);

    if (isNativeOverlaySupported()) {
      if (value) {
        const hasOverlay = await canDrawAndroidOverlays();
        if (!hasOverlay) {
          Alert.alert(
            "Display Over Other Apps",
            "Allow KURAL to draw over other apps so the floating mic icon stays visible on WhatsApp, Meet, and your home screen.",
            [
              { text: "Later", style: "cancel" },
              {
                text: "Enable Now",
                onPress: () => {
                  requestAndroidOverlayPermission();
                },
              },
            ]
          );
        } else {
          await startAndroidOverlay();
        }
      } else {
        await stopAndroidOverlay();
      }
    }
  }

  async function handleSelectStoragePolicy(policy: LocalStoragePolicy) {
    if (policy === "never" && user?.id) {
      await clearUserNotes(user.id);
      Alert.alert("Never Store Enabled", "Stored local notes have been cleared from this device.");
    } else if (policy === "24h" && user?.id) {
      await purgeExpiredNotes(user.id);
    }
    const updated = await saveAppSettings({ localStoragePolicy: policy });
    setSettings(updated);
    setShowStoragePicker(false);
    onStoragePolicyApplied?.();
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
          <Text style={styles.headerTitle}>Settings</Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* GENERAL */}
          <Text style={styles.sectionLabel}>GENERAL</Text>

          <Pressable
            style={styles.cardRow}
            onPress={() => setShowLanguagePicker((prev) => !prev)}
            accessibilityRole="button"
            accessibilityLabel="Languages"
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Languages</Text>
              <Text style={styles.rowSubtitle}>{currentLangLabel}</Text>
            </View>
            <Ionicons
              name={showLanguagePicker ? "chevron-down" : "chevron-forward"}
              size={18}
              color={colors.textSecondary}
            />
          </Pressable>

          {showLanguagePicker && (
            <View style={styles.pickerBox}>
              {LANGUAGE_OPTIONS.map((opt) => {
                const selected = settings.language === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    style={[styles.pickerOption, selected && styles.pickerOptionActive]}
                    onPress={() => handleSelectLanguage(opt.id)}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pickerTitle}>{opt.label}</Text>
                      <Text style={styles.pickerSub}>{opt.subtitle}</Text>
                    </View>
                    {selected && (
                      <Ionicons name="checkmark-circle" size={20} color={colors.heroOrange} />
                    )}
                  </Pressable>
                );
              })}
            </View>
          )}

          {/* DATA & PRIVACY */}
          <Text style={[styles.sectionLabel, { marginTop: spacing.lg }]}>DATA & PRIVACY</Text>

          <View style={styles.cardGroup}>
            <View style={styles.switchRow}>
              <View style={styles.switchTextCol}>
                <Text style={styles.rowTitle}>Improve the model for everyone</Text>
                <Text style={styles.rowDesc}>
                  Allow anonymized transcript quality signals to improve Tamil and English accuracy.
                </Text>
              </View>
              <Switch
                value={settings.improveModel}
                onValueChange={handleToggleImproveModel}
                trackColor={{ false: colors.border, true: colors.heroOrange }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>

          <View style={styles.cardGroup}>
            <View style={styles.switchRow}>
              <View style={styles.switchTextCol}>
                <Text style={styles.rowTitle}>Cloud notes sync</Text>
                <Text style={styles.rowDesc}>
                  Sync transcripts, summaries, and action items securely to Supabase across devices.
                </Text>
              </View>
              <Switch
                value={settings.cloudSyncEnabled}
                onValueChange={handleToggleCloudSync}
                trackColor={{ false: colors.border, true: colors.heroOrange }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>

          <View style={styles.cardGroup}>
            <View style={styles.switchRow}>
              <View style={styles.switchTextCol}>
                <Text style={styles.rowTitle}>Floating Transcriber Bubble</Text>
                <Text style={styles.rowDesc}>
                  Keep a draggable quick-transcribe icon ready for Tanglish, Tamil, and English.
                </Text>
              </View>
              <Switch
                value={settings.floatingBubbleEnabled}
                onValueChange={handleToggleFloatingBubble}
                trackColor={{ false: colors.border, true: colors.heroOrange }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>

          <Pressable
            style={styles.cardRow}
            onPress={() => setShowStoragePicker((prev) => !prev)}
            accessibilityRole="button"
            accessibilityLabel="Local data storage"
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Local data storage</Text>
              <Text style={styles.rowSubtitle}>{currentStorageLabel}</Text>
            </View>
            <Ionicons
              name={showStoragePicker ? "chevron-down" : "chevron-forward"}
              size={18}
              color={colors.textSecondary}
            />
          </Pressable>

          {showStoragePicker && (
            <View style={styles.pickerBox}>
              {STORAGE_POLICY_OPTIONS.map((opt) => {
                const selected = settings.localStoragePolicy === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    style={[styles.pickerOption, selected && styles.pickerOptionActive]}
                    onPress={() => handleSelectStoragePolicy(opt.id)}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pickerTitle}>{opt.label}</Text>
                      <Text style={styles.pickerSub}>{opt.subtitle}</Text>
                    </View>
                    {selected && (
                      <Ionicons name="checkmark-circle" size={20} color={colors.heroOrange} />
                    )}
                  </Pressable>
                );
              })}
            </View>
          )}

          {/* App Version Footer */}
          <Text style={styles.versionText}>APP VERSION {appVersion}</Text>
        </ScrollView>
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
    gap: 10,
  },
  sectionLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    letterSpacing: 0.8,
    color: colors.heroOrange,
    marginBottom: 2,
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 14,
    paddingHorizontal: spacing.md,
  },
  cardGroup: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 14,
    paddingHorizontal: spacing.md,
  },
  rowTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.textPrimary,
  },
  rowSubtitle: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.heroOrange,
    marginTop: 2,
  },
  rowDesc: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
    lineHeight: 17,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  switchTextCol: {
    flex: 1,
  },
  pickerBox: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
  },
  pickerOption: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  pickerOptionActive: {
    backgroundColor: colors.accentMuted,
  },
  pickerTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.textPrimary,
  },
  pickerSub: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  versionText: {
    marginTop: spacing.md,
    fontFamily: fonts.mono,
    fontSize: 12,
    color: colors.textTertiary,
    letterSpacing: 0.6,
  },
});
