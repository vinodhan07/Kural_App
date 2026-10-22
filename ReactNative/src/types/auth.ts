export type AuthProvider = "google" | "otp" | "guest";

export interface UserProfile {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
  readonly avatarUrl?: string | null;
  readonly provider: AuthProvider;
  readonly createdAt: number;
}

export interface AuthState {
  readonly isAuthenticated: boolean;
  readonly isLoading: boolean;
  readonly user: UserProfile | null;
  readonly token: string | null;
  readonly guestCredits: number; // 3 by default for guests, decremented to 0, unlimited on login
}

export const GUEST_INITIAL_CREDITS = 3;
