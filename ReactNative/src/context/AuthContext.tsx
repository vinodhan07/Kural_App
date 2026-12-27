import React, { createContext, useContext, useEffect, useState, useMemo, useCallback } from "react";
import { Alert } from "react-native";
import { AuthState, UserProfile } from "@/types/auth";
import {
  getAuthSession,
  saveAuthSession,
  clearAuthSession,
} from "@/services/authStorage";
import { googleAuth } from "@/services/googleAuth";
import { getBackendBaseUrl } from "@/services/apiConfig";
import { authFetch, refreshSession, setSessionListener } from "@/services/session";
import { clearUserNotes } from "@/services/noteStorage";
import { getGuestCreditsRemaining } from "@/services/guestCredits";

export interface AuthContextType extends AuthState {
  isBootstrapping: boolean;
  isGuestMode: boolean;
  guestCreditsRemaining: number;
  enterGuestMode: () => void;
  exitGuestMode: () => void;
  refreshGuestCredits: () => Promise<number>;
  signInWithGoogle: (
    idToken?: string,
    profile?: Partial<UserProfile>,
    accessToken?: string
  ) => Promise<boolean>;
  promptGoogleSignIn: () => Promise<boolean>;
  sendEmailOtp: (email: string) => Promise<{ success: boolean; message: string; devCode?: string }>;
  verifyEmailOtp: (email: string, code: string) => Promise<boolean>;
  updateProfileName: (firstName: string, lastName: string) => Promise<boolean>;
  fetchAccountStats: () => Promise<{ daysUsed: number; totalApiCalls: number }>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [isGuestMode, setIsGuestMode] = useState(false);
  const [guestCreditsRemaining, setGuestCreditsRemaining] = useState(3);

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

  useEffect(() => {
    setSessionListener((session) => {
      setToken(session?.token ?? null);
      setUser(session?.user ?? null);
    });
    return () => setSessionListener(null);
  }, []);

  // Load existing session on mount and validate/refresh against backend
  useEffect(() => {
    (async () => {
      try {
        const remaining = await getGuestCreditsRemaining();
        setGuestCreditsRemaining(remaining);
        const session = await getAuthSession();
        if (session.token && session.user) {
          // Show the saved session even when offline, so local notes stay available.
          // If the server rejects it, the session listener signs the user out.
          setToken(session.token);
          setUser(session.user);
          const meRes = await authFetch("/api/v1/auth/me").catch(() => null);
          if (meRes?.status === 401) {
            const refreshed = await refreshSession();
            if (refreshed.status === "ended") {
              await clearAuthSession();
              setToken(null);
              setUser(null);
            }
          }
        }
      } catch (e) {
        console.warn("Failed to load auth session on boot:", e);
      } finally {
        setIsLoading(false);
        setIsBootstrapping(false);
      }
    })();
  }, []);

  const isAuthenticated = Boolean(token && user);

  const refreshGuestCredits = useCallback(async (): Promise<number> => {
    const remaining = await getGuestCreditsRemaining();
    setGuestCreditsRemaining(remaining);
    return remaining;
  }, []);

  const enterGuestMode = useCallback(() => {
    setIsGuestMode(true);
  }, []);

  const exitGuestMode = useCallback(() => {
    setIsGuestMode(false);
  }, []);

  const applyAuthUser = useCallback(
    async (receivedToken: string, receivedUser: UserProfile, receivedRefreshToken?: string | null) => {
      await saveAuthSession(receivedToken, receivedUser, receivedRefreshToken);
      setIsGuestMode(false);
      setToken(receivedToken);
      setUser(receivedUser);
    },
    []
  );

  const signInWithGoogle = useCallback(
    async (
      providedIdToken?: string,
      profile?: Partial<UserProfile>,
      providedAccessToken?: string
    ): Promise<boolean> => {
      try {
        setIsLoading(true);
        const backendUrl = getBackendBaseUrl();
        const payload: {
          idToken?: string;
          accessToken?: string;
          userProfile?: Partial<UserProfile>;
        } = {};
        if (providedIdToken) {
          payload.idToken = providedIdToken;
        }
        if (providedAccessToken) {
          payload.accessToken = providedAccessToken;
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

        const { token: receivedToken, refreshToken: receivedRefresh, user: receivedUser } = json.data;
        await applyAuthUser(receivedToken, receivedUser, receivedRefresh);
        return true;
      } catch (err) {
        console.warn("[AuthContext] Google sign-in error:", err instanceof Error ? err.message : err);
        Alert.alert(
          "Sign-In Error",
          "Could not complete sign-in. Please try again."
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

      if (result.idToken || result.accessToken) {
        return await signInWithGoogle(
          result.idToken,
          result.user
            ? {
                id: result.user.id,
                email: result.user.email,
                displayName: result.user.name || result.user.email.split("@")[0],
                avatarUrl: result.user.photo || null,
              }
            : undefined,
          result.accessToken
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
      console.warn("[AuthContext] Google sign-in prompt failed:", err instanceof Error ? err.message : err);
      Alert.alert(
        "Google Sign-In",
        "Could not complete Google sign-in. Please try again."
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
        const { token: receivedToken, refreshToken: receivedRefresh, user: receivedUser } = json.data;
        await applyAuthUser(receivedToken, receivedUser, receivedRefresh);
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

  const updateProfileName = useCallback(
    async (firstName: string, lastName: string): Promise<boolean> => {
      if (!token) return false;
      try {
        const res = await authFetch("/api/v1/auth/profile", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ firstName, lastName }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json?.error?.message || "Could not update profile name");
        }
        await applyAuthUser(json.data.token, json.data.user);
        return true;
      } catch (err) {
        Alert.alert(
          "Update Failed",
          err instanceof Error ? err.message : "Could not update profile name."
        );
        return false;
      }
    },
    [token, applyAuthUser]
  );

  const fetchAccountStats = useCallback(async (): Promise<{
    daysUsed: number;
    totalApiCalls: number;
  }> => {
    const fallbackDays = user?.createdAt
      ? Math.max(1, Math.ceil((Date.now() - user.createdAt) / (24 * 60 * 60 * 1000)))
      : 1;
    if (!token) {
      return { daysUsed: fallbackDays, totalApiCalls: 0 };
    }
    try {
      const res = await authFetch("/api/v1/auth/stats");
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        return {
          daysUsed: Number(json.data.daysUsed ?? fallbackDays),
          totalApiCalls: Number(json.data.totalApiCalls ?? 0),
        };
      }
    } catch {
      // Fallback to local createdAt calculation
    }
    return { daysUsed: fallbackDays, totalApiCalls: 0 };
  }, [token, user]);

  const signOut = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    try {
      const session = await getAuthSession();
      if (session.refreshToken) {
        const backendUrl = getBackendBaseUrl();
        await fetch(`${backendUrl}/api/v1/auth/logout`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken: session.refreshToken }),
        }).catch(() => {});
      }
    } catch {
      // Ignore network failure on logout
    }
    await googleAuth.signOut();
    await clearAuthSession();
    setIsGuestMode(false);
    setToken(null);
    setUser(null);
    setIsLoading(false);
  }, []);

  const deleteAccount = useCallback(async (): Promise<boolean> => {
    const userId = user?.id;
    if (!userId) return false;
    try {
      const res = await authFetch("/api/v1/auth/account", { method: "DELETE" });
      if (!res.ok) return false;
    } catch {
      return false;
    }
    await clearUserNotes(userId).catch((err) => console.warn("Local cleanup failed:", err));
    await googleAuth.signOut();
    await clearAuthSession();
    setIsGuestMode(false);
    setToken(null);
    setUser(null);
    return true;
  }, [user]);

  const contextValue = useMemo<AuthContextType>(
    () => ({
      isAuthenticated,
      isLoading,
      isBootstrapping,
      isGuestMode,
      guestCreditsRemaining,
      enterGuestMode,
      exitGuestMode,
      refreshGuestCredits,
      user,
      token,
      signInWithGoogle,
      promptGoogleSignIn,
      sendEmailOtp,
      verifyEmailOtp,
      updateProfileName,
      fetchAccountStats,
      signOut,
      deleteAccount,
    }),
    [
      isAuthenticated,
      isLoading,
      isBootstrapping,
      isGuestMode,
      guestCreditsRemaining,
      enterGuestMode,
      exitGuestMode,
      refreshGuestCredits,
      user,
      token,
      signInWithGoogle,
      promptGoogleSignIn,
      sendEmailOtp,
      verifyEmailOtp,
      updateProfileName,
      fetchAccountStats,
      signOut,
      deleteAccount,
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
