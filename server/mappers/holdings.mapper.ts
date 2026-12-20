import { formatUnits } from "viem";
import type { Lot } from "@server/utils/fifo";
import { roundToTwoDecimals } from "@server/utils/formatterUtils";

function toAmount(units: bigint, decimals: number): number {
  return Number.parseFloat(formatUnits(units, decimals));
}

export function mapToLotDto(lot: Lot, decimals: number, tokenPrice: number): LotDto {
  const amount = toAmount(lot.amount, decimals);
  return {
    acquiredAt: lot.acquiredAt,
    amount,
    value: roundToTwoDecimals(amount * tokenPrice),
    origin: lot.origin,
    txHash: lot.txHash,
  };
}

export function mapToUnknownLotDto(units: bigint, decimals: number, tokenPrice: number): LotDto {
  const amount = toAmount(units, decimals);
  return {
    acquiredAt: null,
    amount,
    value: roundToTwoDecimals(amount * tokenPrice),
    origin: "unknown",
    txHash: null,
  };
}
