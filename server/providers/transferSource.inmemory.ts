import type { TokenRef, Transfer, TransferSource } from "./transferSource";

const refKey = (t: TokenRef) => `${t.network}:${t.tokenAddress?.toLowerCase() ?? "native"}`;

/**
 * Test adapter: serves the seeded native-Token transfers and those of the
 * Tokens asked for, leaving out the truncated Networks' transfers, as the port
 * promises, for any Address, with no network call and no API key.
 */
export function createInMemoryTransferSource(
  transfers: Transfer[] = [],
  truncatedNetworks: NetworkId[] = [],
): TransferSource {
  return {
    async listTransfers(_walletAddress, tokens) {
      const asked = new Set(tokens.map(refKey));
      return {
        transfers: transfers
          .filter(t => !truncatedNetworks.includes(t.network))
          .filter(t => t.tokenAddress === null || asked.has(refKey(t)))
          .map(t => ({ ...t })),
        truncatedNetworks: [...truncatedNetworks],
      };
    },
  };
}
