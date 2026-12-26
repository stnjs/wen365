import type { useSupabaseAdmin } from "@server/utils/supabase";
import { upstreamFailed } from "@server/errors";
import type { NonceRepo } from "./nonce.repo";

type SupabaseAdmin = ReturnType<typeof useSupabaseAdmin>;

/**
 * Supabase-backed implementation of NonceRepo, through the `spend_nonce`
 * function in docs/SUPABASE_SETUP.md, which records and reports in one statement.
 * Any error, a missing function included, throws `upstreamFailed("supabase")`,
 * so a sign-in whose nonce cannot be recorded is refused.
 */
export function createSupabaseNonceRepo(supabase: SupabaseAdmin): NonceRepo {
  return {
    async spend(nonce: string, expiresAt: Date): Promise<boolean> {
      const { data, error } = await supabase.rpc("spend_nonce", {
        nonce_value: nonce,
        nonce_expires_at: expiresAt.toISOString(),
      });
      if (error) {
        throw upstreamFailed("supabase", { cause: error, details: { op: "spend_nonce" } });
      }
      return data === true;
    },
  };
}
