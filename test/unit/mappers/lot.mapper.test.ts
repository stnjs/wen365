import { describe, it, expect } from "vitest";
import { mapToLotDto } from "@server/mappers/lot.mapper";

// Intent: the approved tracker contract, AC-6 — each Lot reaches the client
// with its purchase time or none, decimal amount, today's value and origin;
// the lot-explorer-links contract, AC-1 — and a dated Lot with its arrival.
// The approved Lots endpoint fixes contract, AC-2 — the types refuse a dated Lot
// of unknown origin, a Lot with no date that claims one, and a too-long Token with Lots.

describe("mapToLotDto", () => {
  it("turns a dated Lot's raw units into decimal units valued at today's price", () => {
    const arrival = { network: "eth-mainnet", transactionHash: `0x${"3c".repeat(32)}` } as const;

    const dto = mapToLotDto(
      { acquiredAt: "2024-01-01T00:00:00Z", amount: 1_500_000n, origin: "bridge", arrival },
      6,
      2.5,
    );

    expect(dto).toEqual({
      acquiredAt: "2024-01-01T00:00:00Z",
      amount: 1.5,
      value: 3.75,
      origin: "bridge",
      arrival: { network: "eth-mainnet", transactionHash: `0x${"3c".repeat(32)}` },
    });
  });

  it("gives units without a purchase date the unknown origin", () => {
    const dto = mapToLotDto({ amount: 250_000_000_000_000_000n }, 18, 2000);

    expect(dto).toEqual({ acquiredAt: null, amount: 0.25, value: 500, origin: "unknown" });
  });

  it("rounds today's value to cents", () => {
    const dto = mapToLotDto({ amount: 1n }, 0, 0.125);

    expect(dto.value).toBe(0.13);
  });
});

describe("Lot types", () => {
  // `pnpm type-check` compiles these; each @ts-expect-error fails the check if the shape is allowed.
  it("refuse the mixes the contract excludes", () => {
    const amounts = { amount: 1, value: 1 };
    const accepted: LotDto[] = [
      { acquiredAt: "2024-01-01T00:00:00Z", origin: "bridge", arrival: null, ...amounts },
      { acquiredAt: null, origin: "unknown", ...amounts },
    ];
    // @ts-expect-error a dated Lot arrived by transfer or bridge, never unknown
    const datedUnknown: LotDto = {
      acquiredAt: "2024-01-01T00:00:00Z",
      origin: "unknown",
      arrival: null,
      ...amounts,
    };
    // @ts-expect-error a Lot with no date cannot claim a bridge
    const undatedBridge: LotDto = { acquiredAt: null, origin: "bridge", arrival: null, ...amounts };
    const base = {
      network: "eth-mainnet",
      tokenAddress: null,
      tokenMetadata: { symbol: "ETH", decimals: 18, name: "Ethereum", logo: null },
      tokenPrice: 1,
      tokenBalance: 1,
      tokenValue: 1,
    } as const;
    // @ts-expect-error a Token whose history is too long carries no Lots
    const tooLongWithLots: TokenLotsDto = { ...base, historyTooLong: true, lots: accepted };

    expect([accepted, datedUnknown, undatedBridge, tooLongWithLots]).toHaveLength(4);
  });
});
