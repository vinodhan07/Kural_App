import * as SecureStore from "expo-secure-store";
import { GUEST_INITIAL_CREDITS, UserProfile } from "@/types/auth";

const TOKEN_KEY = "myvoice_auth_token";
const USER_KEY = "myvoice_user_profile";
const GUEST_CREDITS_KEY = "myvoice_guest_credits";

export async function saveAuthSession(token: string, user: UserProfile): Promise<void> {
  try {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user));
  } catch (err) {
    console.error("Failed to save auth session to SecureStore:", err);
  }
}

export async function getAuthSession(): Promise<{ token: string | null; user: UserProfile | null }> {
  try {
    const token = await SecureStore.getItemAsync(TOKEN_KEY);
    const userJson = await SecureStore.getItemAsync(USER_KEY);
    const user = userJson ? (JSON.parse(userJson) as UserProfile) : null;
    return { token, user };
  } catch (err) {
    console.error("Failed to retrieve auth session from SecureStore:", err);
    return { token: null, user: null };
  }
}

export async function clearAuthSession(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(USER_KEY);
  } catch (err) {
    console.error("Failed to clear auth session from SecureStore:", err);
  }
}

export async function getGuestCredits(): Promise<number> {
  try {
    const stored = await SecureStore.getItemAsync(GUEST_CREDITS_KEY);
    if (stored === null) {
      // First time guest entry: initialize to GUEST_INITIAL_CREDITS (3)
      await SecureStore.setItemAsync(GUEST_CREDITS_KEY, String(GUEST_INITIAL_CREDITS));
      return GUEST_INITIAL_CREDITS;
    }
    const parsed = parseInt(stored, 10);
    return isNaN(parsed) ? GUEST_INITIAL_CREDITS : parsed;
  } catch (err) {
    console.error("Failed to read guest credits:", err);
    return GUEST_INITIAL_CREDITS;
  }
}

export async function decrementGuestCredit(): Promise<number> {
  try {
    const current = await getGuestCredits();
    const updated = Math.max(0, current - 1);
    await SecureStore.setItemAsync(GUEST_CREDITS_KEY, String(updated));
    return updated;
  } catch (err) {
    console.error("Failed to decrement guest credit:", err);
    return 0;
  }
}

export async function resetGuestCredits(): Promise<void> {
  try {
    await SecureStore.setItemAsync(GUEST_CREDITS_KEY, String(GUEST_INITIAL_CREDITS));
  } catch (err) {
    console.error("Failed to reset guest credits:", err);
  }
}
