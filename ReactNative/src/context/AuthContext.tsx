import React, { createContext, useContext, useEffect, useState, useMemo, useCallback } from "react";
import { Alert, Platform } from "react-native";
import { AuthState, GUEST_INITIAL_CREDITS, UserProfile } from "@/types/auth";
import {
  getAuthSession,
  saveAuthSession,
  clearAuthSession,
  getGuestCredits,
  decrementGuestCredit,
  resetGuestCredits,
} from "@/services/authStorage";
import { claimGuestNotes } from "@/services/noteStorage";
import { googleAuth } from "@/services/googleAuth";

export interface AuthContextType extends AuthState {
  isGuestSession: boolean;
  hasAvailableCredits: boolean;
  startGuestSession: () => void;
  consumeCredit: () => Promise<number>;
  signInWithGoogle: (idToken?: string, profile?: Partial<UserProfile>) => Promise<boolean>;
  promptGoogleSignIn: () => Promise<boolean>;
  sendEmailOtp: (email: string) => Promise<{ success: boolean; message: string; devCode?: string }>;
  verifyEmailOtp: (email: string, code: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  refreshCredits: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

function getBackendBaseUrl(): string {
  if (__DEV__) {
    if (Platform.OS === "web") {
      return "http://localhost:5000";
    }
    // On physical mobile device running in Expo Go, talk to local PC backend
    return "http://192.168.1.5:5000";
  }
  const url = process.env.EXPO_PUBLIC_BACKEND_URL;
  return url ? url.replace(/\/+$/, "") : "http://localhost:5000";
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [guestCredits, setGuestCredits] = useState<number>(GUEST_INITIAL_CREDITS);
  const [isGuestSession, setIsGuestSession] = useState<boolean>(false);

  // Environment-provided Google OAuth Web Client ID (used as server audience for native and web)
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID_WEB;

  const isGoogleConfigured = Boolean(
    webClientId && !webClientId.includes("YOUR_GOOGLE")
  );

  useEffect(() => {
    if (webClientId) {
      googleAuth.configure(webClientId);
    }
  }, [webClientId]);

  // Load existing session and guest credits on mount
  useEffect(() => {
    (async () => {
      try {
        const session = await getAuthSession();
        if (session.token && session.user) {
          setToken(session.token);
          setUser(session.user);
        } else {
          const credits = await getGuestCredits();
          setGuestCredits(credits);
        }
      } catch (e) {
        console.warn("Failed to load auth session on boot:", e);
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const isAuthenticated = Boolean(token && user);
  const hasAvailableCredits = isAuthenticated || guestCredits > 0;

  // Deducts 1 credit for guest users (unlimited for authenticated users)
  const consumeCredit = useCallback(async (): Promise<number> => {
    if (isAuthenticated) {
      return Infinity;
    }
    const remaining = await decrementGuestCredit();
    setGuestCredits(remaining);
    return remaining;
  }, [isAuthenticated]);

  const refreshCredits = useCallback(async () => {
    const credits = await getGuestCredits();
    setGuestCredits(credits);
  }, []);

  const startGuestSession = useCallback(() => {
    setIsGuestSession(true);
  }, []);

  const applyAuthUser = useCallback(async (receivedToken: string, receivedUser: UserProfile) => {
    await saveAuthSession(receivedToken, receivedUser);
    setToken(receivedToken);
    setUser(receivedUser);
    setIsGuestSession(false);
    await claimGuestNotes(receivedUser.id);
  }, []);

  const signInWithGoogle = useCallback(
    async (providedIdToken?: string, profile?: Partial<UserProfile>): Promise<boolean> => {
      try {
        setIsLoading(true);
        const backendUrl = getBackendBaseUrl();
        const payload: { idToken?: string; userProfile?: Partial<UserProfile> } = {};
        if (providedIdToken) {
          payload.idToken = providedIdToken;
        }
        if (profile) {
          payload.userProfile = profile;
        }

        const res = await fetch(`${backendUrl}/api/v1/auth/google`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json?.error?.message || "Google authentication failed");
        }

        const { token: receivedToken, user: receivedUser } = json.data;
        await applyAuthUser(receivedToken, receivedUser);
        return true;
      } catch (err) {
        console.error("Google sign-in error:", err);
        Alert.alert(
          "Sign-In Error",
          err instanceof Error ? err.message : "Authentication failed. Please try again."
        );
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [applyAuthUser]
  );

  const promptGoogleSignIn = useCallback(async (): Promise<boolean> => {
    if (!isGoogleConfigured || !webClientId) {
      Alert.alert(
        "Google Sign-In",
        "Google OAuth is not configured. Please ensure EXPO_PUBLIC_GOOGLE_CLIENT_ID_WEB is set in your .env file."
      );
      return false;
    }

    try {
      setIsLoading(true);
      const result = await googleAuth.signIn();

      if (result.cancelled) {
        return false;
      }

      if (!result.success) {
        if (result.error) {
          Alert.alert("Google Sign-In", result.error);
        }
        return false;
      }

      if (result.idToken) {
        return await signInWithGoogle(
          result.idToken,
          result.user
            ? {
                id: result.user.id,
                email: result.user.email,
                displayName: result.user.name || result.user.email.split("@")[0],
                avatarUrl: result.user.photo || null,
              }
            : undefined
        );
      } else if (result.user) {
        return await signInWithGoogle(undefined, {
          id: result.user.id,
          email: result.user.email,
          displayName: result.user.name || result.user.email.split("@")[0],
          avatarUrl: result.user.photo || null,
        });
      }

      return false;
    } catch (err) {
      console.error("Google sign-in prompt failed:", err);
      Alert.alert(
        "Google Sign-In",
        err instanceof Error ? err.message : "Could not complete Google sign-in. Please try again."
      );
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [isGoogleConfigured, webClientId, signInWithGoogle]);

  const sendEmailOtp = useCallback(async (email: string) => {
    const backendUrl = getBackendBaseUrl();
    const res = await fetch(`${backendUrl}/api/v1/auth/otp/send`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim().toLowerCase() }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json?.error?.message || "Failed to send verification code");
    }
    return json.data;
  }, []);

  const verifyEmailOtp = useCallback(
    async (email: string, code: string): Promise<boolean> => {
      try {
        setIsLoading(true);
        const backendUrl = getBackendBaseUrl();
        const res = await fetch(`${backendUrl}/api/v1/auth/otp/verify`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
            code: code.trim(),
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json?.error?.message || "Invalid verification code");
        }
        const { token: receivedToken, user: receivedUser } = json.data;
        await applyAuthUser(receivedToken, receivedUser);
        return true;
      } catch (err) {
        console.error("OTP verification error:", err);
        Alert.alert(
          "Verification Error",
          err instanceof Error ? err.message : "Verification failed. Please check the code."
        );
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [applyAuthUser]
  );

  const signOut = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    await googleAuth.signOut();
    await clearAuthSession();
    await resetGuestCredits();
    setToken(null);
    setUser(null);
    setIsGuestSession(false);
    setGuestCredits(GUEST_INITIAL_CREDITS);
    setIsLoading(false);
  }, []);

  const contextValue = useMemo<AuthContextType>(
    () => ({
      isAuthenticated,
      isGuestSession,
      isLoading,
      user,
      token,
      guestCredits,
      hasAvailableCredits,
      startGuestSession,
      consumeCredit,
      signInWithGoogle,
      promptGoogleSignIn,
      sendEmailOtp,
      verifyEmailOtp,
      signOut,
      refreshCredits,
    }),
    [
      isAuthenticated,
      isGuestSession,
      isLoading,
      user,
      token,
      guestCredits,
      hasAvailableCredits,
      startGuestSession,
      consumeCredit,
      signInWithGoogle,
      promptGoogleSignIn,
      sendEmailOtp,
      verifyEmailOtp,
      signOut,
      refreshCredits,
    ]
  );

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
