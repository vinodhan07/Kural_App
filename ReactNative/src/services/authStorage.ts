import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { GUEST_INITIAL_CREDITS, UserProfile } from "@/types/auth";

const TOKEN_KEY = "myvoice_auth_token";
const USER_KEY = "myvoice_user_profile";
const GUEST_CREDITS_KEY = "myvoice_guest_credits";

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

export async function saveAuthSession(token: string, user: UserProfile): Promise<void> {
  try {
    await setStorageItem(TOKEN_KEY, token);
    await setStorageItem(USER_KEY, JSON.stringify(user));
  } catch (err) {
    console.error("Failed to save auth session:", err);
  }
}

export async function getAuthSession(): Promise<{ token: string | null; user: UserProfile | null }> {
  try {
    const token = await getStorageItem(TOKEN_KEY);
    const userJson = await getStorageItem(USER_KEY);
    const user = userJson ? (JSON.parse(userJson) as UserProfile) : null;
    return { token, user };
  } catch (err) {
    console.warn("No active session found:", err);
    return { token: null, user: null };
  }
}

export async function clearAuthSession(): Promise<void> {
  try {
    await removeStorageItem(TOKEN_KEY);
    await removeStorageItem(USER_KEY);
  } catch (err) {
    console.error("Failed to clear auth session:", err);
  }
}

export async function getGuestCredits(): Promise<number> {
  try {
    const stored = await getStorageItem(GUEST_CREDITS_KEY);
    if (stored === null) {
      // First time guest entry: initialize to GUEST_INITIAL_CREDITS (3)
      await setStorageItem(GUEST_CREDITS_KEY, String(GUEST_INITIAL_CREDITS));
      return GUEST_INITIAL_CREDITS;
    }
    const parsed = parseInt(stored, 10);
    return isNaN(parsed) ? GUEST_INITIAL_CREDITS : parsed;
  } catch (err) {
    console.warn("Failed to read guest credits, fallback to default:", err);
    return GUEST_INITIAL_CREDITS;
  }
}

export async function decrementGuestCredit(): Promise<number> {
  try {
    const current = await getGuestCredits();
    const updated = Math.max(0, current - 1);
    await setStorageItem(GUEST_CREDITS_KEY, String(updated));
    return updated;
  } catch (err) {
    console.error("Failed to decrement guest credit:", err);
    return 0;
  }
}

export async function resetGuestCredits(): Promise<void> {
  try {
    await setStorageItem(GUEST_CREDITS_KEY, String(GUEST_INITIAL_CREDITS));
  } catch (err) {
    console.error("Failed to reset guest credits:", err);
  }
}
