import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "../config/env.js";

let supabaseClient: SupabaseClient | null = null;

function normalizeSupabaseUrl(raw: string): string {
  return raw.trim().replace(/\/rest\/v1\/?$/, "").replace(/\/+$/, "");
}

export function isSupabaseConfigured(): boolean {
  return Boolean(env.SUPABASE_URL?.trim() && env.SUPABASE_SERVICE_ROLE_KEY?.trim());
}

export function shouldUseSupabaseCore(): boolean {
  return env.NODE_ENV !== "test" && isSupabaseConfigured();
}

/** True when Supabase is not in use, or when it answers a trivial query. */
export async function checkSupabaseReady(): Promise<boolean> {
  if (!shouldUseSupabaseCore()) return true;
  try {
    const { error } = await getSupabaseClient().from("users").select("id").limit(1);
    return !error;
  } catch {
    return false;
  }
}

export function getSupabaseClient(): SupabaseClient {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase is not configured (missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY)");
  }
  if (!supabaseClient) {
    supabaseClient = createClient(
      normalizeSupabaseUrl(env.SUPABASE_URL!),
      env.SUPABASE_SERVICE_ROLE_KEY!.trim(),
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );
  }
  return supabaseClient;
}
