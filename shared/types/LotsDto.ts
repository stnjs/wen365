import type { NetworkId } from "./NetworkId";
import type { TokenMetadataDto } from "./TokenMetadataDto";

/**
 * How a Lot's units arrived (ADR-0007):
 * - `transfer`: an arrival, dated on arrival
 * - `bridge`: carried from another Network, keeping its original purchase date
 * - `unknown`: units the transfer history does not explain; no date
 */
export type LotOrigin = "transfer" | "bridge" | "unknown";

export interface LotDto {
  /** ISO 8601 UTC instant of purchase; null when the date is unknown. */
  acquiredAt: string | null;
  /** Units of the Token, as a decimal number. */
  amount: number;
  /** Today's USD value of the Lot. */
  value: number;
  origin: LotOrigin;
}

export interface TokenLotsDto {
  network: NetworkId;
  tokenAddress: string | null;
  tokenMetadata: TokenMetadataDto;
  tokenPrice: number;
  /** The Network's transfer history exceeded the page cap; no Lots are given. */
  historyTooLong: boolean;
  /** Oldest first; a Lot with an unknown date comes last. */
  lots: LotDto[];
}

export interface LotsDto {
  tokens: TokenLotsDto[];
}
