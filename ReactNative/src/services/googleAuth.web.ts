import { GoogleAuthResult, GoogleAuthService } from "./googleAuth.types";

class WebGoogleAuthService implements GoogleAuthService {
  public isAvailable = true;
  private webClientId = "";
  private scriptLoaded = false;

  public configure(webClientId: string): void {
    this.webClientId = webClientId;
    if (typeof window !== "undefined") {
      this.loadGsiScript().catch((e) => {
        console.warn("[GoogleAuth.web] Failed to preload Google Identity Services script:", e);
      });
    }
  }

  private loadGsiScript(): Promise<void> {
    if (typeof window === "undefined") {
      return Promise.resolve();
    }
    if ((window as any).google?.accounts?.id || (window as any).google?.accounts?.oauth2) {
      this.scriptLoaded = true;
      return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
      const existing = document.getElementById("google-gsi-client");
      if (existing) {
        existing.addEventListener("load", () => {
          this.scriptLoaded = true;
          resolve();
        });
        existing.addEventListener("error", (e) => reject(e));
        return;
      }

      const script = document.createElement("script");
      script.id = "google-gsi-client";
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = () => {
        this.scriptLoaded = true;
        resolve();
      };
      script.onerror = (e) => reject(e);
      document.head.appendChild(script);
    });
  }

  public async signIn(): Promise<GoogleAuthResult> {
    if (typeof window === "undefined") {
      return { success: false, error: "Web authentication requires a browser environment" };
    }

    try {
      await this.loadGsiScript();
      const google = (window as any).google;

      if (!google?.accounts?.oauth2) {
        return {
          success: false,
          error: "Google Identity Services could not be loaded in browser. Check network connection.",
        };
      }

      return new Promise<GoogleAuthResult>((resolve) => {
        try {
          const client = google.accounts.oauth2.initTokenClient({
            client_id: this.webClientId,
            scope: "email profile openid",
            callback: async (tokenResponse: any) => {
              if (tokenResponse?.error) {
                if (tokenResponse.error === "popup_closed_by_user") {
                  resolve({ success: false, cancelled: true });
                  return;
                }
                resolve({
                  success: false,
                  error: tokenResponse.error_description || tokenResponse.error,
                });
                return;
              }

              const accessToken = tokenResponse?.access_token;
              if (!accessToken) {
                resolve({ success: false, error: "No access token received from Google." });
                return;
              }

              try {
                // Fetch user profile using access token
                const userRes = await fetch("https://www.googleapis.com/userinfo/v2/me", {
                  headers: { Authorization: `Bearer ${accessToken}` },
                });
                const userData = await userRes.json();

                if (!userData?.email) {
                  resolve({ success: false, error: "Could not retrieve user email from Google." });
                  return;
                }

                resolve({
                  success: true,
                  idToken: tokenResponse.id_token || undefined,
                  accessToken,
                  user: {
                    id: String(userData.id || Date.now()),
                    email: userData.email,
                    name: userData.name || userData.email.split("@")[0],
                    photo: userData.picture || null,
                  },
                });
              } catch (err: any) {
                resolve({
                  success: false,
                  error: err?.message || "Failed to fetch Google profile details.",
                });
              }
            },
          });

          client.requestAccessToken({ prompt: "select_account" });
        } catch (err: any) {
          console.error("[GoogleAuth.web] InitTokenClient error:", err);
          resolve({
            success: false,
            error: err?.message || "Failed to initialize Google Web Sign-In.",
          });
        }
      });
    } catch (err: any) {
      console.error("[GoogleAuth.web] Sign-in error:", err);
      return {
        success: false,
        error: err?.message || "Google Sign-In failed on web.",
      };
    }
  }

  public async signOut(): Promise<void> {
    if (typeof window !== "undefined" && (window as any).google?.accounts?.id) {
      try {
        (window as any).google.accounts.id.disableAutoSelect();
      } catch (e) {
        console.warn("[GoogleAuth.web] Sign out warning:", e);
      }
    }
  }
}

export const googleAuth: GoogleAuthService = new WebGoogleAuthService();
