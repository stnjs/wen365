/**
 * Port: a Wallet's Token transfer history, read from the current Data
 * provider (ADR-0007, ADR-0008).
 *
 * Every transfer is either an arrival at the Address or a send from it;
 * transfers from the Address to itself are left out by the adapter, since
 * they move nothing. Amounts are raw integer units of the Token.
 */
export interface Transfer {
  /** Unique per transfer and direction; the adapter drops repeats. */
  id: string;
  /** Hash of the transaction the transfer is part of; one transaction may hold several transfers. */
  transactionHash: string;
  network: NetworkId;
  /** Lowercase contract Address; null for the Network's native Token. */
  tokenAddress: string | null;
  symbol: string | null;
  decimals: number;
  amount: bigint;
  direction: "in" | "out";
  /** ISO 8601 UTC instant of the block. */
  timestamp: string;
}

export interface TokenRef {
  network: NetworkId;
  tokenAddress: string | null;
}

export interface TransferHistory {
  transfers: Transfer[];
  /** Networks whose history exceeded the page cap; their transfers are left out. */
  truncatedNetworks: NetworkId[];
}

export interface TransferSource {
  /**
   * Native-Token transfers on every Network, plus the transfers of `tokens`.
   * Failures are `DomainError`s (ADR-0004).
   */
  listTransfers(walletAddress: string, tokens: readonly TokenRef[]): Promise<TransferHistory>;
}
