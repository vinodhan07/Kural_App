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
    // eslint-disable-next-line @typescript-eslint/no-var-requires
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
        console.error("[GoogleAuth.native] Native Sign-in error:", error);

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
          }
        }

        return {
          success: false,
          error: error?.message || "Google sign-in failed. Please try again.",
        };
      }
    }

    // 2. In-App WebBrowser Auth flow (Runs inside standard Expo Go)
    try {
      const redirectUri = "https://auth.expo.io/@vinodhan/my-voice";
      const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(
        this.webClientId
      )}&response_type=token%20id_token&scope=${encodeURIComponent(
        "email profile openid"
      )}&redirect_uri=${encodeURIComponent(redirectUri)}&nonce=${Date.now()}`;

      const authResult = await WebBrowser.openAuthSessionAsync(authUrl, redirectUri);

      if (authResult.type === "cancel" || authResult.type === "dismiss") {
        return { success: false, cancelled: true };
      }

      if (authResult.type === "success" && authResult.url) {
        const hash = authResult.url.split("#")[1] || authResult.url.split("?")[1] || "";
        const params = new URLSearchParams(hash);
        const idToken = params.get("id_token") || undefined;
        const accessToken = params.get("access_token");

        if (idToken) {
          return { success: true, idToken };
        }

        if (accessToken) {
          const userRes = await fetch("https://www.googleapis.com/userinfo/v2/me", {
            headers: { Authorization: `Bearer ${accessToken}` },
          });
          const userData = await userRes.json();
          if (userData && userData.email) {
            return {
              success: true,
              user: {
                id: String(userData.id || Date.now()),
                email: userData.email,
                name: userData.name || userData.email.split("@")[0],
                photo: userData.picture || null,
              },
            };
          }
        }
      }

      return {
        success: false,
        error:
          "Google Sign-In in Expo Go could not finish. To test native 1-tap Google login on mobile, build your APK using 'eas build -p android --profile preview'.",
      };
    } catch (e: any) {
      console.warn("[GoogleAuth.native] WebBrowser auth fallback error:", e);
      return {
        success: false,
        error: e?.message || "Could not complete Google Sign-In.",
      };
    }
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
