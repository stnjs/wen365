import type { Transfer, TransferSource } from "./transferSource";

/**
 * Test adapter: serves the transfers it was seeded with for any Address, with
 * no network call and no API key.
 */
export function createInMemoryTransferSource(
  transfers: Transfer[] = [],
  truncatedNetworks: NetworkId[] = [],
): TransferSource {
  return {
    async listTransfers() {
      return {
        transfers: transfers.map(t => ({ ...t })),
        truncatedNetworks: [...truncatedNetworks],
      };
    },
  };
}
