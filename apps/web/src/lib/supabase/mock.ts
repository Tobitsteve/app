import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Faux client Supabase RÉSERVÉ au développement local sans base.
 * Actif uniquement si NEXT_PUBLIC_ENABLE_MOCK=1 ET NODE_ENV !== "production".
 * En production, une configuration absente provoque une erreur (fail-closed), jamais un faux succès.
 */
export function mockEnabled(): boolean {
  return process.env.NEXT_PUBLIC_ENABLE_MOCK === "1" && process.env.NODE_ENV !== "production";
}

export function missingConfigError(): Error {
  return new Error(
    "Supabase n'est pas configuré : renseignez NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_ANON_KEY dans apps/web/.env.local."
  );
}

function builder(): unknown {
  const b: Record<string, unknown> = {};
  const chain = () => b;
  for (const m of ["select", "insert", "update", "delete", "upsert", "eq", "neq", "in", "is", "order", "limit", "gte", "lte"]) {
    b[m] = chain;
  }
  b.single = async () => ({ data: null, error: null });
  b.maybeSingle = async () => ({ data: null, error: null });
  b.then = (resolve: (v: { data: unknown[]; error: null }) => void) => resolve({ data: [], error: null });
  return b;
}

export function createMockClient(): SupabaseClient {
  return {
    auth: {
      getUser: async () => ({ data: { user: null }, error: null }),
      signInWithPassword: async () => ({ data: null, error: { message: "Supabase non configuré" } }),
      signUp: async () => ({ data: null, error: { message: "Supabase non configuré" } }),
      signOut: async () => ({ error: null }),
    },
    from: () => builder(),
    rpc: async () => ({ data: null, error: { message: "Supabase non configuré" } }),
    storage: { from: () => ({ upload: async () => ({ error: { message: "mock" } }), createSignedUrl: async () => ({ data: null, error: { message: "mock" } }) }) },
  } as unknown as SupabaseClient;
}
