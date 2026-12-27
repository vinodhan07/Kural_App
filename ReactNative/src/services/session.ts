import { UserProfile } from "@/types/auth";
import { getBackendBaseUrl } from "./apiConfig";
import { clearAuthSession, getAuthSession, saveAuthSession } from "./authStorage";

/** Called with the new session after a refresh, or null once the session has ended. */
type SessionListener = (session: { token: string; user: UserProfile } | null) => void;

/** `offline` means the session may still be good but could not be renewed right now. */
type RefreshResult = { status: "ok"; token: string } | { status: "ended" } | { status: "offline" };

const EXPIRY_MARGIN_MS = 60_000;

let listener: SessionListener | null = null;
let activeRefresh: Promise<RefreshResult> | null = null;

export function setSessionListener(next: SessionListener | null): void {
  listener = next;
}

function isExpiring(token: string): boolean {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { exp } = JSON.parse(atob(payload)) as { exp?: number };
    return typeof exp === "number" && exp * 1000 - Date.now() < EXPIRY_MARGIN_MS;
  } catch {
    return false; // Unreadable: let the server decide, a 401 still triggers a refresh
  }
}

async function runRefresh(): Promise<RefreshResult> {
  const session = await getAuthSession();
  if (!session.refreshToken || !session.user) return { status: "ended" };

  let res: Response;
  try {
    res = await fetch(`${getBackendBaseUrl()}/api/v1/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: session.refreshToken }),
    });
  } catch {
    return { status: "offline" };
  }

  // The user signed out, or signed in again, while the request was running
  const current = await getAuthSession();
  if (current.refreshToken !== session.refreshToken) {
    return current.token ? { status: "ok", token: current.token } : { status: "ended" };
  }

  if (res.status === 401) {
    await clearAuthSession();
    listener?.(null);
    return { status: "ended" };
  }

  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.data?.token) return { status: "offline" };

  const user = (json.data.user as UserProfile | undefined) ?? session.user;
  await saveAuthSession(json.data.token, user, json.data.refreshToken);
  listener?.({ token: json.data.token, user });
  return { status: "ok", token: json.data.token };
}

/**
 * Renews the session. Concurrent callers share one request: the server treats a
 * reused refresh token as theft and signs the user out on every device.
 */
export function refreshSession(): Promise<RefreshResult> {
  if (!activeRefresh) {
    activeRefresh = runRefresh().finally(() => {
      activeRefresh = null;
    });
  }
  return activeRefresh;
}

/** The current access token, renewed first when it is about to expire. Null when signed out. */
export async function getAccessToken(): Promise<string | null> {
  const { token } = await getAuthSession();
  if (!token) return null;
  if (!isExpiring(token)) return token;
  const refreshed = await refreshSession();
  if (refreshed.status === "ok") return refreshed.token;
  return refreshed.status === "offline" ? token : null;
}

/** fetch() against the backend with the user's token, renewed and retried once on a 401. */
export async function authFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const send = (token: string | null) =>
    fetch(`${getBackendBaseUrl()}${path}`, {
      ...init,
      headers: {
        ...(init.headers as Record<string, string> | undefined),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

  const token = await getAccessToken();
  const res = await send(token);
  if (res.status !== 401 || !token) return res;

  const refreshed = await refreshSession();
  return refreshed.status === "ok" ? send(refreshed.token) : res;
}
