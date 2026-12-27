import type { NetworkId } from "./NetworkId";
import type { TokenMetadataDto } from "./TokenMetadataDto";

/**
 * How a dated Lot's units arrived (ADR-0007):
 * - `transfer`: an arrival, dated on arrival
 * - `bridge`: carried from another Network, keeping its original purchase date
 */
export type DatedLotOrigin = "transfer" | "bridge";

/** The arrival a dated Lot's purchase date comes from, on the Network it landed on. */
export interface LotArrival {
  network: NetworkId;
  transactionHash: string;
}

interface LotAmounts {
  /** Units of the Token, as a decimal number. */
  amount: number;
  /** Today's USD value of the Lot. */
  value: number;
}

/** A Lot whose purchase date the transfer history gives. */
export interface DatedLotDto extends LotAmounts {
  /** ISO 8601 UTC instant of purchase. */
  acquiredAt: string;
  origin: DatedLotOrigin;
  /**
   * Its own arrival for a `transfer`; for a `bridge`, the arrival on the
   * Network its units were first dated on. Null only in demo mode, whose Lots
   * have no transactions.
   */
  arrival: LotArrival | null;
}

/** Units the transfer history does not explain: no date, so no origin to give. */
export interface UndatedLotDto extends LotAmounts {
  acquiredAt: null;
  origin: "unknown";
}

export type LotDto = DatedLotDto | UndatedLotDto;

interface TokenLotsBase {
  network: NetworkId;
  tokenAddress: string | null;
  tokenMetadata: TokenMetadataDto;
  tokenPrice: number;
  /** The balance the Lots were squared against, as a decimal number. */
  tokenBalance: number;
  /** USD value of `tokenBalance`. */
  tokenValue: number;
}

export type TokenLotsDto = TokenLotsBase &
  (
    | {
        historyTooLong: false;
        /** Oldest first; a Lot with an unknown date comes last. */
        lots: LotDto[];
      }
    | {
        /** The Network's transfer history exceeded the page cap; no Lots are given. */
        historyTooLong: true;
        lots?: never;
      }
  );

export interface LotsDto {
  tokens: TokenLotsDto[];
}
