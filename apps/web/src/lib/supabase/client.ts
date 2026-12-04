import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createMockClient, mockEnabled, missingConfigError } from "./mock";

export function createClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    if (mockEnabled()) return createMockClient();
    throw missingConfigError();
  }
  return createBrowserClient(url, key);
}
