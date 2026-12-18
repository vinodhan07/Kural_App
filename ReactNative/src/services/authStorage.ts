import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { UserProfile } from "@/types/auth";

const TOKEN_KEY = "myvoice_auth_token";
const REFRESH_TOKEN_KEY = "myvoice_refresh_token";
const USER_KEY = "myvoice_user_profile";

async function setStorageItem(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(key, value);
      }
    } catch (err) {
      console.warn("Web localStorage write error:", err);
    }
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function getStorageItem(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        return window.localStorage.getItem(key);
      }
    } catch (err) {
      console.warn("Web localStorage read error:", err);
    }
    return null;
  }
  return await SecureStore.getItemAsync(key);
}

async function removeStorageItem(key: string): Promise<void> {
  if (Platform.OS === "web") {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.removeItem(key);
      }
    } catch (err) {
      console.warn("Web localStorage remove error:", err);
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export async function saveAuthSession(
  token: string,
  user: UserProfile,
  refreshToken?: string | null
): Promise<void> {
  try {
    await setStorageItem(TOKEN_KEY, token);
    await setStorageItem(USER_KEY, JSON.stringify(user));
    if (refreshToken) {
      await setStorageItem(REFRESH_TOKEN_KEY, refreshToken);
    }
  } catch (err) {
    console.error("Failed to save auth session:", err);
  }
}

export async function getAuthSession(): Promise<{
  token: string | null;
  refreshToken: string | null;
  user: UserProfile | null;
}> {
  try {
    const token = await getStorageItem(TOKEN_KEY);
    const refreshToken = await getStorageItem(REFRESH_TOKEN_KEY);
    const userJson = await getStorageItem(USER_KEY);
    const user = userJson ? (JSON.parse(userJson) as UserProfile) : null;
    return { token, refreshToken, user };
  } catch (err) {
    console.warn("No active session found:", err);
    return { token: null, refreshToken: null, user: null };
  }
}

export async function clearAuthSession(): Promise<void> {
  try {
    await removeStorageItem(TOKEN_KEY);
    await removeStorageItem(REFRESH_TOKEN_KEY);
    await removeStorageItem(USER_KEY);
  } catch (err) {
    console.error("Failed to clear auth session:", err);
  }
}
