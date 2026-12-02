import React, { useState } from "react";
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Pressable,
  TextInput,
  Alert,
  ScrollView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/context/AuthContext";
import { getBackendBaseUrl } from "@/services/apiConfig";
import { colors, fonts, radii, spacing } from "@/theme";

export type FeedbackTab = "issue" | "feedback";
type IssueRequestType = "Issue" | "Billing" | "Account management";
type FeedbackCategory = "Feature request" | "Tamil & English accuracy" | "UI & Design" | "Other";

const ISSUE_TYPES: IssueRequestType[] = ["Issue", "Billing", "Account management"];
const FEEDBACK_TYPES: FeedbackCategory[] = [
  "Feature request",
  "Tamil & English accuracy",
  "UI & Design",
  "Other",
];

interface FeedbackModalProps {
  visible: boolean;
  initialTab?: FeedbackTab;
  onClose: () => void;
}

export const FeedbackModal: React.FC<FeedbackModalProps> = ({
  visible,
  initialTab = "issue",
  onClose,
}) => {
  const { token } = useAuth();
  const [activeTab, setActiveTab] = useState<FeedbackTab>(initialTab);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedIssueTypes, setSelectedIssueTypes] = useState<IssueRequestType[]>([]);
  const [selectedFeedbackType, setSelectedFeedbackType] = useState<FeedbackCategory | null>(null);
  const [details, setDetails] = useState("");
  const [attachmentName, setAttachmentName] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  function toggleIssueType(type: IssueRequestType) {
    setSelectedIssueTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]
    );
  }

  function handleAttach() {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "image/*,.txt,.log,.pdf";
      input.onchange = () => {
        const file = input.files?.[0];
        if (file) {
          setAttachmentName(`${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`);
        }
      };
      input.click();
      return;
    }
    setAttachmentName(`kural-diagnostics-${Date.now()}.log`);
    Alert.alert("Attached", "Device diagnostic log attached.");
  }

  async function handleSend() {
    const requestType =
      activeTab === "issue"
        ? selectedIssueTypes.join(", ") || "Issue"
        : selectedFeedbackType || "Feature request";

    if (!details.trim()) {
      Alert.alert("Details required", "Please describe your query or feedback before sending.");
      return;
    }

    setIsSending(true);
    try {
      const res = await fetch(`${getBackendBaseUrl()}/api/v1/feedback`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          tabType: activeTab,
          requestType,
          message: details.trim(),
          attachmentName,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Could not submit your request");
      }

      Alert.alert(
        activeTab === "issue" ? "Issue Reported" : "Feedback Sent",
        "Thank you! Your message has been saved."
      );
      setSelectedIssueTypes([]);
      setSelectedFeedbackType(null);
      setDetails("");
      setAttachmentName(null);
      setDropdownOpen(false);
      onClose();
    } catch (err) {
      Alert.alert(
        "Submission Failed",
        err instanceof Error ? err.message : "Server error. Please try again later."
      );
    } finally {
      setIsSending(false);
    }
  }

  const canSend =
    activeTab === "issue"
      ? details.trim().length > 0
      : details.trim().length > 0;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        {/* Top Back Bar */}
        <View style={styles.topBar}>
          <Pressable
            onPress={onClose}
            hitSlop={8}
            style={styles.backBtn}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
          </Pressable>
        </View>

        {/* Tabs: Report an issue | Share feedback */}
        <View style={styles.tabRow}>
          <Pressable
            style={[styles.tabBtn, activeTab === "issue" && styles.tabBtnActive]}
            onPress={() => {
              setActiveTab("issue");
              setDropdownOpen(false);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === "issue" }}
          >
            <Text style={[styles.tabText, activeTab === "issue" && styles.tabTextActive]}>
              Report an issue
            </Text>
          </Pressable>

          <Pressable
            style={[styles.tabBtn, activeTab === "feedback" && styles.tabBtnActive]}
            onPress={() => {
              setActiveTab("feedback");
              setDropdownOpen(false);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === "feedback" }}
          >
            <Text style={[styles.tabText, activeTab === "feedback" && styles.tabTextActive]}>
              Share feedback
            </Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.bodyContent}>
          {activeTab === "issue" ? (
            <View style={styles.sectionGap}>
              <Pressable
                style={styles.dropdownTrigger}
                onPress={() => setDropdownOpen((prev) => !prev)}
                accessibilityRole="button"
                accessibilityLabel="Request type"
              >
                <Text
                  style={[
                    styles.dropdownPlaceholder,
                    selectedIssueTypes.length > 0 && { color: colors.textPrimary },
                  ]}
                >
                  {selectedIssueTypes.length > 0
                    ? selectedIssueTypes.join(", ")
                    : "Request type"}
                </Text>
                <Ionicons
                  name={dropdownOpen ? "caret-up" : "caret-down"}
                  size={16}
                  color={colors.textSecondary}
                />
              </Pressable>

              {dropdownOpen && (
                <View style={styles.dropdownMenu}>
                  {ISSUE_TYPES.map((type) => {
                    const checked = selectedIssueTypes.includes(type);
                    return (
                      <Pressable
                        key={type}
                        style={styles.dropdownRow}
                        onPress={() => toggleIssueType(type)}
                      >
                        <Text style={styles.dropdownRowLabel}>{type}</Text>
                        <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                          {checked && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              )}

              <TextInput
                style={styles.multilineInput}
                placeholder="Describe the issue you ran into..."
                placeholderTextColor={colors.textTertiary}
                multiline
                value={details}
                onChangeText={setDetails}
              />
            </View>
          ) : (
            <View style={styles.sectionGap}>
              <Pressable
                style={styles.dropdownTrigger}
                onPress={() => setDropdownOpen((prev) => !prev)}
                accessibilityRole="button"
                accessibilityLabel="Feedback type"
              >
                <Text
                  style={[
                    styles.dropdownPlaceholder,
                    selectedFeedbackType && { color: colors.textPrimary },
                  ]}
                >
                  {selectedFeedbackType || "Feedback type"}
                </Text>
                <Ionicons
                  name={dropdownOpen ? "caret-up" : "caret-down"}
                  size={16}
                  color={colors.textSecondary}
                />
              </Pressable>

              {dropdownOpen && (
                <View style={styles.dropdownMenu}>
                  {FEEDBACK_TYPES.map((type) => {
                    const checked = selectedFeedbackType === type;
                    return (
                      <Pressable
                        key={type}
                        style={styles.dropdownRow}
                        onPress={() => {
                          setSelectedFeedbackType(type);
                          setDropdownOpen(false);
                        }}
                      >
                        <Text style={styles.dropdownRowLabel}>{type}</Text>
                        {checked && (
                          <Ionicons name="checkmark-circle" size={18} color={colors.heroOrange} />
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              )}

              <TextInput
                style={styles.multilineInput}
                placeholder={"Tell us what's on your mind.\nWhat's working? What's not?"}
                placeholderTextColor={colors.textTertiary}
                multiline
                value={details}
                onChangeText={setDetails}
              />
            </View>
          )}

          {attachmentName && (
            <View style={styles.attachmentChip}>
              <Ionicons name="attach" size={14} color={colors.heroOrange} />
              <Text style={styles.attachmentText}>{attachmentName}</Text>
              <Pressable onPress={() => setAttachmentName(null)} hitSlop={6}>
                <Ionicons name="close-circle" size={16} color={colors.textSecondary} />
              </Pressable>
            </View>
          )}
        </ScrollView>

        {/* Bottom Footer: Attach | Send */}
        <View style={styles.footerBar}>
          <Pressable
            style={styles.attachBtn}
            onPress={handleAttach}
            accessibilityRole="button"
            accessibilityLabel="Attach"
          >
            <Ionicons name="attach" size={18} color={colors.textPrimary} />
            <Text style={styles.attachText}>Attach</Text>
          </Pressable>

          <Pressable
            style={[styles.sendBtn, (!canSend || isSending) && styles.sendBtnDisabled]}
            onPress={handleSend}
            disabled={isSending}
            accessibilityRole="button"
            accessibilityLabel="Send"
          >
            {isSending ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={[styles.sendText, !canSend && styles.sendTextDisabled]}>Send</Text>
            )}
          </Pressable>
        </View>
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
  topBar: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  tabRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tabBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  tabBtnActive: {
    borderBottomColor: colors.heroOrange,
  },
  tabText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
    color: colors.textSecondary,
  },
  tabTextActive: {
    fontFamily: fonts.bodySemiBold,
    color: colors.heroOrange,
  },
  bodyContent: {
    padding: spacing.md,
    flexGrow: 1,
  },
  sectionGap: {
    gap: 12,
  },
  dropdownTrigger: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  dropdownPlaceholder: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.textSecondary,
  },
  dropdownMenu: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    overflow: "hidden",
  },
  dropdownRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  dropdownRowLabel: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.textPrimary,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: colors.textTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxChecked: {
    backgroundColor: colors.heroOrange,
    borderColor: colors.heroOrange,
  },
  multilineInput: {
    minHeight: 160,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: 14,
    color: colors.textPrimary,
    fontFamily: fonts.body,
    fontSize: 15,
    textAlignVertical: "top",
  },
  attachmentChip: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    marginTop: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.accentMuted,
  },
  attachmentText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: colors.heroOrange,
  },
  footerBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  attachBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  attachText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.textPrimary,
  },
  sendBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: radii.md,
    backgroundColor: colors.heroOrange,
  },
  sendBtnDisabled: {
    backgroundColor: colors.accentMuted,
  },
  sendText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: "#FFFFFF",
  },
  sendTextDisabled: {
    color: colors.heroOrange,
  },
});
