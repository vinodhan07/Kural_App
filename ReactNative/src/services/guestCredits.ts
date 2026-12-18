import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

export const MAX_GUEST_CREDITS = 3;
const GUEST_CREDITS_USED_KEY = "kural_guest_credits_used";

async function readCount(): Promise<number> {
  try {
    const raw =
      Platform.OS === "web"
        ? typeof window !== "undefined" && window.localStorage
          ? window.localStorage.getItem(GUEST_CREDITS_USED_KEY)
          : null
        : await SecureStore.getItemAsync(GUEST_CREDITS_USED_KEY);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

async function writeCount(count: number): Promise<void> {
  try {
    const val = String(Math.max(0, Math.min(MAX_GUEST_CREDITS, count)));
    if (Platform.OS === "web") {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(GUEST_CREDITS_USED_KEY, val);
      }
      return;
    }
    await SecureStore.setItemAsync(GUEST_CREDITS_USED_KEY, val);
  } catch {
    // Non-fatal
  }
}

export async function getGuestCreditsUsed(): Promise<number> {
  return readCount();
}

export async function getGuestCreditsRemaining(): Promise<number> {
  const used = await readCount();
  return Math.max(0, MAX_GUEST_CREDITS - used);
}

export async function consumeGuestCredit(): Promise<number> {
  const used = await readCount();
  const next = Math.min(MAX_GUEST_CREDITS, used + 1);
  await writeCount(next);
  return Math.max(0, MAX_GUEST_CREDITS - next);
}
