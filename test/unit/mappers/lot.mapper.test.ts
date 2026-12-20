import { describe, it, expect } from "vitest";
import { mapToLotDto } from "@server/mappers/lot.mapper";

// Intent: the approved tracker contract, AC-6 — each Lot reaches the client
// with its purchase time or none, decimal amount, today's value and origin.

describe("mapToLotDto", () => {
  it("turns a dated Lot's raw units into decimal units valued at today's price", () => {
    const dto = mapToLotDto(
      { acquiredAt: "2024-01-01T00:00:00Z", amount: 1_500_000n, origin: "bridge" },
      6,
      2.5,
    );

    expect(dto).toEqual({
      acquiredAt: "2024-01-01T00:00:00Z",
      amount: 1.5,
      value: 3.75,
      origin: "bridge",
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
