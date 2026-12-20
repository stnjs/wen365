import { describe, it, expect } from "vitest";
import type { Transfer } from "@server/providers";
import { poolKey, replayLots, squareWithBalance, type Lot } from "@server/utils/fifo";

// Intent: the approved tracker contract — AC-2 (FIFO replay), AC-3 (squaring
// with the live balance) and AC-4 (carrying dates across Networks).

const ETH = 10n ** 18n;
const ETH_POOL = poolKey("eth-mainnet", null);
const BASE_POOL = poolKey("base-mainnet", null);

let seq = 0;
function transfer(
  overrides: Partial<Transfer> & Pick<Transfer, "direction" | "amount" | "timestamp">,
): Transfer {
  seq += 1;
  return {
    id: `t${seq}`,
    network: "eth-mainnet",
    tokenAddress: null,
    symbol: "ETH",
    decimals: 18,
    txHash: `0xhash${seq}`,
    ...overrides,
  };
}
const arrive = (amount: bigint, timestamp: string, more: Partial<Transfer> = {}) =>
  transfer({ direction: "in", amount, timestamp, ...more });
const send = (amount: bigint, timestamp: string, more: Partial<Transfer> = {}) =>
  transfer({ direction: "out", amount, timestamp, ...more });

const summary = (lots: Lot[] | undefined) =>
  (lots ?? []).map(l => [l.acquiredAt, l.amount, l.origin]);

describe("replayLots", () => {
  it("takes a send from the oldest Lot and keeps the remainder's purchase date", () => {
    const lots = replayLots([
      arrive(10n, "2024-01-01T00:00:00Z"),
      arrive(5n, "2024-03-01T00:00:00Z"),
      send(4n, "2024-04-01T00:00:00Z"),
    ]);

    expect(summary(lots.get(ETH_POOL))).toEqual([
      ["2024-01-01T00:00:00Z", 6n, "transfer"],
      ["2024-03-01T00:00:00Z", 5n, "transfer"],
    ]);
  });

  it("closes the oldest Lot and splits the next one when a send spans both", () => {
    const lots = replayLots([
      arrive(10n, "2024-01-01T00:00:00Z"),
      arrive(5n, "2024-03-01T00:00:00Z"),
      send(4n, "2024-04-01T00:00:00Z"),
      send(7n, "2024-05-01T00:00:00Z"),
    ]);

    expect(summary(lots.get(ETH_POOL))).toEqual([["2024-03-01T00:00:00Z", 4n, "transfer"]]);
  });

  it("keeps a single wei exact on an 18-decimal Token", () => {
    const lots = replayLots([
      arrive(ETH + 1n, "2024-01-01T00:00:00Z"),
      send(ETH, "2024-02-01T00:00:00Z"),
    ]);

    expect(lots.get(ETH_POOL)?.[0]?.amount).toBe(1n);
  });

  it("never leaves a negative Lot when a send exceeds every known arrival", () => {
    const lots = replayLots([
      arrive(1n, "2024-01-01T00:00:00Z"),
      send(3n, "2024-02-01T00:00:00Z"),
      arrive(2n, "2024-03-01T00:00:00Z"),
    ]);

    expect(summary(lots.get(ETH_POOL))).toEqual([["2024-03-01T00:00:00Z", 2n, "transfer"]]);
  });

  it("replays in time order whatever order the transfers come in", () => {
    const lots = replayLots([
      send(4n, "2024-04-01T00:00:00Z"),
      arrive(5n, "2024-03-01T00:00:00Z"),
      arrive(10n, "2024-01-01T00:00:00Z"),
    ]);

    expect(summary(lots.get(ETH_POOL))).toEqual([
      ["2024-01-01T00:00:00Z", 6n, "transfer"],
      ["2024-03-01T00:00:00Z", 5n, "transfer"],
    ]);
  });

  it("labels an arrival as a swap when the same transaction sends from the Address", () => {
    const usdc = {
      tokenAddress: "0x00000000000000000000000000000000000000c1",
      symbol: "USDC",
      decimals: 6,
    };

    const lots = replayLots([
      arrive(ETH, "2024-01-01T00:00:00Z"),
      send(ETH, "2024-02-01T00:00:00Z", { txHash: "0xswap" }),
      arrive(3000_000000n, "2024-02-01T00:00:00Z", { ...usdc, txHash: "0xswap" }),
    ]);

    expect(summary(lots.get(poolKey("eth-mainnet", usdc.tokenAddress)))).toEqual([
      ["2024-02-01T00:00:00Z", 3000_000000n, "swap"],
    ]);
  });
});

describe("replayLots across Networks", () => {
  const sent = "2024-06-01T12:00:00Z";
  const bridged = (amount: bigint, timestamp: string, more: Partial<Transfer> = {}) =>
    arrive(amount, timestamp, { network: "base-mainnet", ...more });

  it("carries the purchase date to an arrival 2 hours later at 99% of the send", () => {
    const lots = replayLots([
      arrive(ETH, "2024-01-01T00:00:00Z"),
      send(ETH, sent),
      bridged((ETH * 99n) / 100n, "2024-06-01T14:00:00Z"),
    ]);

    expect(summary(lots.get(BASE_POOL))).toEqual([
      ["2024-01-01T00:00:00Z", (ETH * 99n) / 100n, "bridge"],
    ]);
    expect(lots.get(ETH_POOL) ?? []).toEqual([]);
  });

  it.each([
    ["2 hours and 1 second later", ETH, "2024-06-01T14:00:01Z", {}],
    ["1.01% smaller", (ETH * 9899n) / 10000n, "2024-06-01T13:00:00Z", {}],
    ["larger than the send", ETH + 1n, "2024-06-01T13:00:00Z", {}],
    ["a different symbol", ETH, "2024-06-01T13:00:00Z", { symbol: "WETH" }],
    ["earlier than the send", ETH, "2024-06-01T11:59:59Z", {}],
  ])("dates an arrival %s on arrival", (_label, amount, at, more) => {
    const lots = replayLots([
      arrive(ETH, "2024-01-01T00:00:00Z"),
      send(ETH, sent),
      bridged(amount, at, more),
    ]);

    expect(summary(lots.get(BASE_POOL))).toEqual([[at, amount, "transfer"]]);
  });

  it("gives the send's dates to the earliest of two qualifying arrivals", () => {
    const lots = replayLots([
      arrive(ETH, "2024-01-01T00:00:00Z"),
      send(ETH, sent),
      bridged(ETH, "2024-06-01T13:30:00Z"),
      bridged(ETH, "2024-06-01T12:30:00Z"),
    ]);

    expect(summary(lots.get(BASE_POOL))).toEqual([
      ["2024-01-01T00:00:00Z", ETH, "bridge"],
      ["2024-06-01T13:30:00Z", ETH, "transfer"],
    ]);
  });

  it("carries the newest Lots of a send and takes a 1% shortfall off the oldest", () => {
    const lots = replayLots([
      arrive(ETH, "2024-01-01T00:00:00Z"),
      arrive(ETH, "2024-02-01T00:00:00Z"),
      arrive(ETH, "2024-03-01T00:00:00Z"),
      send(3n * ETH, sent),
      bridged((3n * ETH * 99n) / 100n, "2024-06-01T13:00:00Z"),
    ]);

    expect(summary(lots.get(BASE_POOL))).toEqual([
      ["2024-01-01T00:00:00Z", ETH - (3n * ETH) / 100n, "bridge"],
      ["2024-02-01T00:00:00Z", ETH, "bridge"],
      ["2024-03-01T00:00:00Z", ETH, "bridge"],
    ]);
  });

  it("sends carried Lots first when they are older than the Lots already there", () => {
    const lots = replayLots([
      arrive(ETH, "2024-01-01T00:00:00Z"),
      bridged(ETH, "2024-05-01T00:00:00Z"),
      send(ETH, sent),
      bridged(ETH, "2024-06-01T12:10:00Z"),
      send(ETH, "2024-07-01T00:00:00Z", { network: "base-mainnet" }),
    ]);

    expect(summary(lots.get(BASE_POOL))).toEqual([["2024-05-01T00:00:00Z", ETH, "transfer"]]);
  });

  it("dates the part of an arrival the send's known Lots cannot cover on arrival", () => {
    const lots = replayLots([
      arrive(ETH / 2n, "2024-01-01T00:00:00Z"),
      send(ETH, sent),
      bridged(ETH, "2024-06-01T13:00:00Z"),
    ]);

    expect(summary(lots.get(BASE_POOL))).toEqual([
      ["2024-01-01T00:00:00Z", ETH / 2n, "bridge"],
      ["2024-06-01T13:00:00Z", ETH / 2n, "transfer"],
    ]);
  });
});

describe("squareWithBalance", () => {
  const lots = (): Lot[] => [
    { acquiredAt: "2024-01-01T00:00:00Z", amount: 6n * ETH, origin: "transfer", txHash: "0xa" },
    { acquiredAt: "2024-03-01T00:00:00Z", amount: 5n * ETH, origin: "transfer", txHash: "0xb" },
  ];

  it("leaves the Lots alone when they match the balance", () => {
    const squared = squareWithBalance(lots(), 11n * ETH);

    expect(squared).toEqual({ lots: lots(), unknownAmount: 0n });
  });

  it("takes a surplus off the oldest Lots", () => {
    const squared = squareWithBalance(lots(), 8n * ETH);

    expect(summary(squared.lots)).toEqual([
      ["2024-01-01T00:00:00Z", 3n * ETH, "transfer"],
      ["2024-03-01T00:00:00Z", 5n * ETH, "transfer"],
    ]);
  });

  it("reports a shortfall as an amount with no date", () => {
    const squared = squareWithBalance(lots(), 13n * ETH);

    expect(squared.lots).toEqual(lots());
    expect(squared.unknownAmount).toBe(2n * ETH);
  });

  // One Lot of 0.999999999 ETH: a balance of exactly 1 ETH differs from it by
  // 1e9 wei, which is one part in a billion of that balance.
  const nearlyOneEth = (): Lot[] => [
    {
      acquiredAt: "2024-01-01T00:00:00Z",
      amount: 999_999_999n * 10n ** 9n,
      origin: "transfer",
      txHash: "0xa",
    },
  ];

  it("ignores a difference just under one part in a billion of the balance", () => {
    const squared = squareWithBalance(nearlyOneEth(), ETH - 1n);

    expect(squared.unknownAmount).toBe(0n);
  });

  it("counts a difference of one part in a billion of the balance", () => {
    const squared = squareWithBalance(nearlyOneEth(), ETH);

    expect(squared.unknownAmount).toBe(10n ** 9n);
  });
});
