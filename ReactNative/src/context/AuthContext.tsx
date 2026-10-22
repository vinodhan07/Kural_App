import React, { createContext, useContext, useEffect, useState, useMemo, useCallback } from "react";
import * as WebBrowser from "expo-web-browser";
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

WebBrowser.maybeCompleteAuthSession();

interface AuthContextType extends AuthState {
  hasAvailableCredits: boolean;
  consumeCredit: () => Promise<number>;
  signInWithGoogle: (idToken?: string) => Promise<boolean>;
  requestOtp: (email: string) => Promise<{ success: boolean; devCode?: string }>;
  signInWithOtp: (email: string, code: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  refreshCredits: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

function getBackendBaseUrl(): string {
  const url = process.env.EXPO_PUBLIC_BACKEND_URL;
  return url ? url.replace(/\/+$/, "") : "https://food-recipie-application-with-ai.onrender.com";
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [guestCredits, setGuestCredits] = useState<number>(GUEST_INITIAL_CREDITS);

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

  const refreshCredits = async () => {
    const credits = await getGuestCredits();
    setGuestCredits(credits);
  };

  const signInWithGoogle = async (providedIdToken?: string): Promise<boolean> => {
    try {
      setIsLoading(true);
      const backendUrl = getBackendBaseUrl();
      const idToken = providedIdToken || `mock_google_${Date.now()}`;

      const res = await fetch(`${backendUrl}/api/v1/auth/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Google authentication failed");
      }

      const { token: receivedToken, user: receivedUser } = json.data;
      await saveAuthSession(receivedToken, receivedUser);
      setToken(receivedToken);
      setUser(receivedUser);

      // Auto-claim any notes dictated during the 3-credit trial!
      await claimGuestNotes(receivedUser.id);
      return true;
    } catch (err) {
      console.error("Google sign-in error:", err);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const requestOtp = async (email: string): Promise<{ success: boolean; devCode?: string }> => {
    try {
      const backendUrl = getBackendBaseUrl();
      const res = await fetch(`${backendUrl}/api/v1/auth/otp/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to send verification code");
      }
      return { success: true, devCode: json.data?.devCode };
    } catch (err) {
      console.error("Request OTP error:", err);
      return { success: false };
    }
  };

  const signInWithOtp = async (email: string, code: string): Promise<boolean> => {
    try {
      setIsLoading(true);
      const backendUrl = getBackendBaseUrl();
      const res = await fetch(`${backendUrl}/api/v1/auth/otp/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Invalid verification code");
      }

      const { token: receivedToken, user: receivedUser } = json.data;
      await saveAuthSession(receivedToken, receivedUser);
      setToken(receivedToken);
      setUser(receivedUser);

      // Auto-claim trial notes
      await claimGuestNotes(receivedUser.id);
      return true;
    } catch (err) {
      console.error("OTP verification error:", err);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const signOut = async (): Promise<void> => {
    setIsLoading(true);
    await clearAuthSession();
    await resetGuestCredits();
    setToken(null);
    setUser(null);
    setGuestCredits(GUEST_INITIAL_CREDITS);
    setIsLoading(false);
  };

  const contextValue = useMemo<AuthContextType>(
    () => ({
      isAuthenticated,
      isLoading,
      user,
      token,
      guestCredits,
      hasAvailableCredits,
      consumeCredit,
      signInWithGoogle,
      requestOtp,
      signInWithOtp,
      signOut,
      refreshCredits,
    }),
    [isAuthenticated, isLoading, user, token, guestCredits, hasAvailableCredits, consumeCredit]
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
