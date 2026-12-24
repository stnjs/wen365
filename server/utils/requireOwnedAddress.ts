import type { H3Event } from "h3";
import { forbidden } from "@server/errors";
import { validateParams } from "@server/utils/validation";
import { WalletAddressParamsSchema } from "@server/types/common";

/**
 * Requires the Session and returns the path Address it owns. The order is the
 * contract: no Session is 401 before anything else, a malformed Address is
 * 400, and an Address owned by another Wallet is 403, so a caller learns
 * nothing about an Address before it proves it owns it.
 */
export async function requireOwnedAddress(event: H3Event): Promise<string> {
  const session = await requireUserSession(event);
  const { walletAddress } = validateParams(event, WalletAddressParamsSchema);

  if (session.user.address.toLowerCase() !== walletAddress.toLowerCase()) {
    throw forbidden("Session wallet does not match requested address");
  }
  return walletAddress;
}
