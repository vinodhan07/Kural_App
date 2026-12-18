export interface GoogleAuthUser {
  id: string;
  email: string;
  name?: string | null;
  photo?: string | null;
}

export interface GoogleAuthResult {
  success: boolean;
  idToken?: string;
  accessToken?: string;
  user?: GoogleAuthUser;
  error?: string;
  cancelled?: boolean;
}

export interface GoogleAuthService {
  isAvailable: boolean;
  configure: (webClientId: string) => void;
  signIn: () => Promise<GoogleAuthResult>;
  signOut: () => Promise<void>;
}
