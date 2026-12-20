import type { NetworkId } from "./NetworkId";
import type { TokenMetadataDto } from "./TokenMetadataDto";

/**
 * How a Lot's units arrived (ADR-0007):
 * - `swap`: in a transaction that also sent something from the Address (a trade)
 * - `transfer`: a plain arrival, dated on arrival
 * - `bridge`: carried from another Network, keeping its original purchase date
 * - `unknown`: units the transfer history does not explain; no date
 */
export type LotOrigin = "swap" | "transfer" | "bridge" | "unknown";

export interface LotDto {
  /** ISO 8601 UTC instant of purchase; null when the date is unknown. */
  acquiredAt: string | null;
  /** Units of the Token, as a decimal number. */
  amount: number;
  /** Today's USD value of the Lot. */
  value: number;
  origin: LotOrigin;
  /** Transaction that brought the units in; null when unknown. */
  txHash: string | null;
}

export interface TokenHoldingsDto {
  network: NetworkId;
  tokenAddress: string | null;
  tokenMetadata: TokenMetadataDto;
  tokenPrice: number;
  /** The Network's transfer history exceeded the page cap; no Lots are given. */
  historyTooLong: boolean;
  /** Oldest first; a Lot with an unknown date comes last. */
  lots: LotDto[];
}

export interface HoldingsDto {
  tokens: TokenHoldingsDto[];
}
