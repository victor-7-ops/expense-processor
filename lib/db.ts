import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "./supabase";
import { mockSupabase } from "./mock-db";
import { hasSupabase } from "./env";

/**
 * Returns a supabase-js-compatible client: the real service-role client
 * when Supabase env vars are configured, or an in-memory mock store
 * otherwise. This lets every API route use identical query code in both
 * modes, so the app is fully demoable without a live Supabase project.
 */
export function getDb(): SupabaseClient {
  if (hasSupabase) {
    const admin = getSupabaseAdmin();
    if (admin) return admin;
  }
  return mockSupabase as unknown as SupabaseClient;
}

export const usingMockDb = !hasSupabase;
