import { formatUnits } from "viem";
import type { Lot } from "@server/utils/fifo";
import { roundToTwoDecimals } from "@server/utils/formatterUtils";

/** Units the transfer history does not explain (the squaring shortfall): no date. */
export interface UndatedUnits {
  amount: bigint;
}

/** A Lot as the client sees it: decimal units valued at today's price. */
export function mapToLotDto(lot: Lot, decimals: number, tokenPrice: number): DatedLotDto;
export function mapToLotDto(lot: UndatedUnits, decimals: number, tokenPrice: number): UndatedLotDto;
export function mapToLotDto(lot: Lot | UndatedUnits, decimals: number, tokenPrice: number): LotDto {
  const amount = Number.parseFloat(formatUnits(lot.amount, decimals));
  const value = roundToTwoDecimals(amount * tokenPrice);
  if ("acquiredAt" in lot) {
    return { acquiredAt: lot.acquiredAt, amount, value, origin: lot.origin };
  }
  return { acquiredAt: null, amount, value, origin: "unknown" };
}
