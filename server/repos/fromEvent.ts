import type { H3Event } from "h3";
import { useSupabaseAdmin } from "@server/utils/supabase";
import { createSupabaseWalletRepo } from "./wallet.supabase";
import { createSupabaseSnapshotRepo } from "./snapshot.supabase";
import { createSupabaseNonceRepo } from "./nonce.supabase";
import type { WalletRepo } from "./wallet.repo";
import type { SnapshotRepo } from "./snapshot.repo";
import type { NonceRepo } from "./nonce.repo";

/**
 * Build the Supabase-backed repos for the current request. Called once at the
 * HTTP edge; below this line, services take the repo interfaces and never
 * see an H3Event.
 */
export function reposFromEvent(event: H3Event): {
  wallets: WalletRepo;
  snapshots: SnapshotRepo;
  nonces: NonceRepo;
} {
  const supabase = useSupabaseAdmin(event);
  return {
    wallets: createSupabaseWalletRepo(supabase),
    snapshots: createSupabaseSnapshotRepo(supabase),
    nonces: createSupabaseNonceRepo(supabase),
  };
}
