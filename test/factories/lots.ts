/**
 * Client Lot factories (LotDto is auto-imported in the Nuxt env). Instants sit
 * at local noon, so each calendar date is the one written in any time zone the
 * runner uses.
 */
export const localNoon = (date: string): string => new Date(`${date}T12:00:00`).toISOString();

export const makeDatedLot = (
  purchaseDate: string,
  amount: number,
  value: number,
  origin: DatedLotOrigin = "transfer",
  arrival: LotArrival | null = null,
): LotDto => ({ acquiredAt: localNoon(purchaseDate), origin, amount, value, arrival });

export const makeUndatedLot = (amount: number, value: number): LotDto => ({
  acquiredAt: null,
  origin: "unknown",
  amount,
  value,
});
