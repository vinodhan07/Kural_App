import React, { useState } from "react";
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { CATEGORIES, NoteCategory } from "@/constants/categories";
import { categorizeText } from "@/services/categorizer";
import { VoiceNote } from "@/services/noteStorage";
import { colors, fonts, radii, spacing } from "@/theme";

interface ManualNoteModalProps {
  visible: boolean;
  editingNote?: VoiceNote | null;
  onClose: () => void;
  onSave: (text: string, category: NoteCategory, id?: number) => Promise<void>;
}

interface NoteFormContentProps {
  initialText: string;
  initialCategory: NoteCategory;
  isEditing: boolean;
  onClose: () => void;
  onSave: (text: string, category: NoteCategory) => Promise<void>;
}

const NoteFormContent: React.FC<NoteFormContentProps> = ({
  initialText,
  initialCategory,
  isEditing,
  onClose,
  onSave,
}) => {
  const [text, setText] = useState(initialText);
  const [category, setCategory] = useState<NoteCategory>(initialCategory);
  const [saving, setSaving] = useState(false);

  const handleTextChange = (val: string) => {
    setText(val);
    if (!isEditing && val.length > 5) {
      const suggested = categorizeText(val);
      if (suggested !== "General") {
        setCategory(suggested);
      }
    }
  };

  const handleSave = async () => {
    const trimmed = text.trim();
    if (!trimmed || saving) return;
    try {
      setSaving(true);
      await onSave(trimmed, category);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.modalCard}>
      <View style={styles.header}>
        <View style={styles.headerTitleRow}>
          <Ionicons
            name={isEditing ? "create-outline" : "add-circle-outline"}
            size={20}
            color={colors.accent}
            style={{ marginRight: 8 }}
          />
          <Text style={styles.title}>
            {isEditing ? "Edit Note" : "Create Quick Note"}
          </Text>
        </View>
        <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Ionicons name="close" size={22} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>

      <TextInput
        style={styles.input}
        multiline
        placeholder="Type or paste your note here..."
        placeholderTextColor={colors.textTertiary}
        value={text}
        onChangeText={handleTextChange}
        textAlignVertical="top"
        autoFocus
      />

      <Text style={styles.categoryLabel}>CATEGORY</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryRow}
      >
        {CATEGORIES.map((cat) => {
          const isSelected = cat.id === category;
          return (
            <TouchableOpacity
              key={cat.id}
              style={[styles.categoryPill, isSelected && styles.categoryPillActive]}
              onPress={() => setCategory(cat.id)}
              activeOpacity={0.7}
            >
              <Ionicons
                name={cat.icon}
                size={14}
                color={isSelected ? colors.accent : colors.textSecondary}
                style={{ marginRight: 6 }}
              />
              <Text
                style={[
                  styles.categoryPillText,
                  isSelected && styles.categoryPillTextActive,
                ]}
              >
                {cat.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={styles.actions}>
        <TouchableOpacity style={styles.cancelBtn} onPress={onClose} disabled={saving}>
          <Text style={styles.cancelBtnText}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.saveBtn, (!text.trim() || saving) && styles.saveBtnDisabled]}
          onPress={handleSave}
          disabled={!text.trim() || saving}
        >
          <Text style={styles.saveBtnText}>{saving ? "Saving..." : "Save Note"}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

export const ManualNoteModal: React.FC<ManualNoteModalProps> = ({
  visible,
  editingNote,
  onClose,
  onSave,
}) => {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <TouchableOpacity style={styles.scrim} activeOpacity={1} onPress={onClose} />
        {visible && (
          <NoteFormContent
            key={editingNote ? String(editingNote.id) : "new"}
            initialText={editingNote?.text ?? ""}
            initialCategory={editingNote?.category ?? "General"}
            isEditing={editingNote !== null && editingNote !== undefined}
            onClose={onClose}
            onSave={(text, cat) => onSave(text, cat, editingNote?.id)}
          />
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0, 0, 0, 0.65)",
  },
  scrim: {
    flex: 1,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    borderTopWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    paddingBottom: Platform.OS === "ios" ? spacing.xl : spacing.lg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  headerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.textPrimary,
  },
  input: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.textPrimary,
    fontFamily: fonts.body,
    fontSize: 15,
    padding: spacing.md,
    minHeight: 120,
    maxHeight: 220,
  },
  categoryLabel: {
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 1,
    color: colors.textTertiary,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  categoryRow: {
    flexDirection: "row",
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  categoryPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  categoryPillActive: {
    borderColor: colors.accent,
    backgroundColor: "rgba(255, 107, 0, 0.12)",
  },
  categoryPillText: {
    fontFamily: fonts.mono,
    fontSize: 12,
    color: colors.textSecondary,
  },
  categoryPillTextActive: {
    color: colors.accent,
    fontWeight: "600",
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  cancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceRaised,
  },
  cancelBtnText: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textSecondary,
  },
  saveBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: radii.md,
    backgroundColor: colors.accent,
  },
  saveBtnDisabled: {
    opacity: 0.5,
  },
  saveBtnText: {
    fontFamily: fonts.display,
    fontSize: 14,
    color: "#FFFFFF",
  },
});
