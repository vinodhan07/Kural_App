import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

export type PreferredLanguage = "auto" | "ta" | "en";
export type LocalStoragePolicy = "keep" | "24h" | "never";

export interface AppSettings {
  language: PreferredLanguage;
  improveModel: boolean;
  localStoragePolicy: LocalStoragePolicy;
  cloudSyncEnabled: boolean;
  floatingBubbleEnabled: boolean;
}

const SETTINGS_KEY = "kural_app_settings";

const DEFAULT_SETTINGS: AppSettings = {
  language: "auto",
  improveModel: true,
  localStoragePolicy: "keep",
  cloudSyncEnabled: true,
  floatingBubbleEnabled: true,
};

export const LANGUAGE_OPTIONS: {
  id: PreferredLanguage;
  label: string;
  subtitle: string;
}[] = [
  { id: "auto", label: "Auto (Tamil + English)", subtitle: "Detects Tamil, English & Tanglish" },
  { id: "ta", label: "Tamil (தமிழ்)", subtitle: "Prioritizes Tamil script & speech" },
  { id: "en", label: "English", subtitle: "Prioritizes English speech" },
];

export const STORAGE_POLICY_OPTIONS: {
  id: LocalStoragePolicy;
  label: string;
  subtitle: string;
}[] = [
  { id: "keep", label: "Keep stored", subtitle: "Keep all notes saved locally on device" },
  { id: "24h", label: "Delete after 24 hours", subtitle: "Automatically delete notes older than 24 hours" },
  { id: "never", label: "Never store", subtitle: "Do not persist notes locally (session only)" },
];

export async function getAppSettings(): Promise<AppSettings> {
  try {
    let raw: string | null = null;
    if (Platform.OS === "web") {
      raw =
        typeof window !== "undefined" && window.localStorage
          ? window.localStorage.getItem(SETTINGS_KEY)
          : null;
    } else {
      raw = await SecureStore.getItemAsync(SETTINGS_KEY);
    }
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveAppSettings(next: Partial<AppSettings>): Promise<AppSettings> {
  const current = await getAppSettings();
  const merged: AppSettings = { ...current, ...next };
  const serialized = JSON.stringify(merged);
  try {
    if (Platform.OS === "web") {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(SETTINGS_KEY, serialized);
      }
    } else {
      await SecureStore.setItemAsync(SETTINGS_KEY, serialized);
    }
  } catch (err) {
    console.warn("Failed to save app settings:", err);
  }
  return merged;
}
