import { TurboModuleRegistry, NativeModules } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { GoogleAuthResult, GoogleAuthService } from "./googleAuth.types";

WebBrowser.maybeCompleteAuthSession();

let GoogleSignin: any = null;
let statusCodes: any = null;
let isNativeModuleAvailable = false;

// Check if native Android/iOS binary bindings exist (compiled in APK / Dev build)
const hasNativeModule = Boolean(
  (typeof TurboModuleRegistry !== "undefined" && TurboModuleRegistry.get("RNGoogleSignin")) ||
  NativeModules?.RNGoogleSignin
);

if (hasNativeModule) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("@react-native-google-signin/google-signin");
    GoogleSignin = mod.GoogleSignin;
    statusCodes = mod.statusCodes;
    isNativeModuleAvailable = Boolean(GoogleSignin);
  } catch (err) {
    console.warn("[GoogleAuth.native] Native module failed to initialize:", err);
    isNativeModuleAvailable = false;
  }
}

class NativeGoogleAuthService implements GoogleAuthService {
  public isAvailable = true;
  private webClientId = "";

  public configure(webClientId: string): void {
    this.webClientId = webClientId;
    if (isNativeModuleAvailable && GoogleSignin) {
      try {
        GoogleSignin.configure({
          webClientId,
          offlineAccess: true,
        });
        console.log("[GoogleAuth.native] Native GoogleSignin configured successfully.");
      } catch (err) {
        console.warn("[GoogleAuth.native] Native configure warning:", err);
      }
    }
  }

  public async signIn(): Promise<GoogleAuthResult> {
    // 1. Native One-Tap / Play Services flow (Runs inside Standalone APK or Dev Build)
    if (isNativeModuleAvailable && GoogleSignin) {
      try {
        await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
        const response = await GoogleSignin.signIn();

        if (response && response.type === "cancelled") {
          return { success: false, cancelled: true };
        }

        const payload = response?.data || response;
        const idToken = payload?.idToken || undefined;
        const userInfo = payload?.user;

        if (!idToken && !userInfo?.email) {
          return {
            success: false,
            error: "Google sign-in did not return a valid authentication token or user email.",
          };
        }

        return {
          success: true,
          idToken,
          user: userInfo
            ? {
                id: userInfo.id || String(Date.now()),
                email: userInfo.email,
                name: userInfo.name || null,
                photo: userInfo.photo || null,
              }
            : undefined,
        };
      } catch (error: any) {
        console.warn("[GoogleAuth.native] Native Sign-in error:", {
          code: error?.code,
          message: error?.message,
        });

        if (statusCodes) {
          if (error.code === statusCodes.SIGN_IN_CANCELLED) {
            return { success: false, cancelled: true };
          } else if (error.code === statusCodes.IN_PROGRESS) {
            return { success: false, error: "Sign in is already in progress. Please wait." };
          } else if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
            return {
              success: false,
              error: "Google Play Services is not available or needs an update on your Android device.",
            };
          } else if (String(error?.code) === "10" || String(error?.message || "").includes("DEVELOPER_ERROR")) {
            return {
              success: false,
              error: "Google Sign-In configuration mismatch (check Android SHA-1 and Web Client ID in Google Cloud Console).",
            };
          }
        }

        return {
          success: false,
          error: "Google sign-in failed. Please try again or use Email Sign-In.",
        };
      }
    }

    // 2. Expo Go fallback: auth.expo.io proxy is deprecated by Expo and rejected by Google OAuth
    console.warn(
      "[GoogleAuth.native] Native RNGoogleSignin module is unavailable in Expo Go. Use Email OTP sign-in in Expo Go, or build an APK/Dev Client with 'eas build -p android --profile preview' for native Google Sign-In."
    );
    return {
      success: false,
      error:
        "Google Sign-In is not supported inside Expo Go because Expo's auth proxy is deprecated. Please use 'Sign in with Email' here, or install the EAS APK build for 1-Tap Google Sign-In.",
    };
  }

  public async signOut(): Promise<void> {
    if (isNativeModuleAvailable && GoogleSignin) {
      try {
        await GoogleSignin.signOut();
      } catch (err) {
        console.warn("[GoogleAuth.native] Sign out error:", err);
      }
    }
  }
}

export const googleAuth: GoogleAuthService = new NativeGoogleAuthService();
