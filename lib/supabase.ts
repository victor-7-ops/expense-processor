import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { env, hasSupabase } from "./env";

/**
 * Server-side client using the service-role key (bypasses RLS). Used by
 * API routes for all reads/writes. Returns `null` when Supabase env vars
 * are absent so routes can fall back to mock data instead of crashing.
 */
let _admin: SupabaseClient | null = null;
export function getSupabaseAdmin(): SupabaseClient | null {
  if (!hasSupabase) return null;
  if (!_admin) {
    _admin = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
      auth: { persistSession: false },
    });
  }
  return _admin;
}

/**
 * Browser-safe client using the anon key. Used by client components for
 * read-only queries against tables with permissive SELECT policies.
 */
let _anon: SupabaseClient | null = null;
export function getSupabaseAnon(): SupabaseClient | null {
  if (!env.supabaseUrl || !env.supabaseAnonKey) return null;
  if (!_anon) {
    _anon = createClient(env.supabaseUrl, env.supabaseAnonKey);
  }
  return _anon;
}
