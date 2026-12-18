import { NativeModules, Platform } from "react-native";

interface KuralOverlayNative {
  canDrawOverlays: () => Promise<boolean>;
  requestOverlayPermission: () => Promise<boolean>;
  startOverlay: () => Promise<boolean>;
  stopOverlay: () => Promise<boolean>;
}

const nativeOverlay: KuralOverlayNative | null =
  Platform.OS === "android" ? (NativeModules?.KuralOverlay as KuralOverlayNative | undefined) ?? null : null;

export function isNativeOverlaySupported(): boolean {
  return Boolean(nativeOverlay);
}

export async function canDrawAndroidOverlays(): Promise<boolean> {
  if (!nativeOverlay) return false;
  try {
    return await nativeOverlay.canDrawOverlays();
  } catch {
    return false;
  }
}

export async function requestAndroidOverlayPermission(): Promise<boolean> {
  if (!nativeOverlay) return false;
  try {
    return await nativeOverlay.requestOverlayPermission();
  } catch {
    return false;
  }
}

export async function startAndroidOverlay(): Promise<boolean> {
  if (!nativeOverlay) return false;
  try {
    return await nativeOverlay.startOverlay();
  } catch {
    return false;
  }
}

export async function stopAndroidOverlay(): Promise<boolean> {
  if (!nativeOverlay) return false;
  try {
    return await nativeOverlay.stopOverlay();
  } catch {
    return false;
  }
}
