import type { AlchemyAssetTransfer } from "@server/providers/alchemy/transferSchemas";

/** Synthetic Address used as the Wallet in transfer fixtures. */
export const WALLET = "0x00000000000000000000000000000000000000aa";
const OTHER = "0x00000000000000000000000000000000000000bb";

/**
 * One `alchemy_getAssetTransfers` transfer as Alchemy shapes it: by default an
 * external arrival of 1 ETH at the Wallet.
 */
export const makeAlchemyTransfer = (
  overrides: Partial<AlchemyAssetTransfer> = {},
): AlchemyAssetTransfer => ({
  uniqueId: "0x01:external",
  hash: `0x${"0".repeat(62)}01`,
  from: OTHER,
  to: WALLET,
  asset: "ETH",
  category: "external",
  rawContract: { value: "0xde0b6b3a7640000", address: null, decimal: "0x12" },
  metadata: { blockTimestamp: "2024-01-01T00:00:00.000Z" },
  ...overrides,
});

export const transfersPage = (transfers: AlchemyAssetTransfer[], pageKey?: string) => ({
  jsonrpc: "2.0",
  id: 1,
  result: pageKey ? { transfers, pageKey } : { transfers },
});
