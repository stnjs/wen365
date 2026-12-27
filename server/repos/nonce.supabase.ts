import type { useSupabaseAdmin } from "@server/utils/supabase";
import { upstreamFailed } from "@server/errors";
import type { NonceRepo } from "./nonce.repo";

type SupabaseAdmin = ReturnType<typeof useSupabaseAdmin>;

/**
 * Calls `spend_nonce` from docs/SUPABASE_SETUP.md. Any error, a missing function
 * included, throws, so a nonce that cannot be recorded never signs in.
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
