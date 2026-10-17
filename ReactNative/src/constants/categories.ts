import type { ComponentProps } from "react";
import type { Ionicons } from "@expo/vector-icons";

export type IconName = ComponentProps<typeof Ionicons>["name"];

export type NoteCategory = "General" | "Work" | "Tasks" | "Personal";

export type CategoryDefinition = {
  readonly id: NoteCategory;
  readonly label: string;
  readonly icon: IconName;
  readonly color: string;
  readonly bg: string;
};

export const CATEGORIES: readonly CategoryDefinition[] = [
  { id: "General", label: "General", icon: "document-text-outline", color: "#64748B", bg: "#F1F5F9" },
  { id: "Work", label: "Work", icon: "briefcase-outline", color: "#2563EB", bg: "#EFF6FF" },
  { id: "Tasks", label: "Tasks", icon: "checkbox-outline", color: "#059669", bg: "#ECFDF5" },
  { id: "Personal", label: "Personal", icon: "person-outline", color: "#7C3AED", bg: "#F5F3FF" },
] as const;

export const DEFAULT_CATEGORY: NoteCategory = "General";

export const CATEGORY_IDS: readonly NoteCategory[] = CATEGORIES.map((c) => c.id);

export function isValidCategory(val: unknown): val is NoteCategory {
  return typeof val === "string" && (CATEGORY_IDS as readonly string[]).includes(val);
}
