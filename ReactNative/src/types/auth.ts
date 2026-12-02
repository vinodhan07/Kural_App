export type AuthProvider = "google" | "otp";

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
}
