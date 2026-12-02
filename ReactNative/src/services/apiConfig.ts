import Constants from "expo-constants";
import { Platform } from "react-native";

/**
 * Resolves the backend API base URL for web, Expo Go mobile, and production.
 * In development on mobile, extracts the Metro bundler's LAN host IP from
 * Expo Constants so the phone always connects to the active PC IP.
 */
export function getBackendBaseUrl(): string {
  if (__DEV__) {
    if (Platform.OS === "web") {
      return "http://localhost:5000";
    }

    const hostUri =
      Constants.expoConfig?.hostUri ??
      (Constants as unknown as { manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } } })
        .manifest2?.extra?.expoGo?.debuggerHost;

    if (hostUri) {
      const host = hostUri.split(":")[0];
      if (host && host !== "localhost" && host !== "127.0.0.1") {
        return `http://${host}:5000`;
      }
    }

    const envUrl = process.env.EXPO_PUBLIC_BACKEND_URL;
    if (envUrl && !envUrl.includes("onrender.com")) {
      return envUrl.replace(/\/+$/, "");
    }

    return "http://192.168.1.5:5000";
  }

  const url = process.env.EXPO_PUBLIC_BACKEND_URL;
  return url ? url.replace(/\/+$/, "") : "http://localhost:5000";
}
