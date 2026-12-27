import { describe, it, expect } from "vitest";
import type { Transfer } from "@server/providers";
import { poolKey, replayLots, squareWithBalance, squaredLots, type Lot } from "@server/utils/fifo";

// Intent: the approved tracker contract — AC-2 (FIFO replay), AC-3 (squaring
// with the live balance) and AC-4 (carrying dates across Networks).

const ETH = 10n ** 18n;
const ETH_POOL = poolKey("eth-mainnet", null);
const BASE_POOL = poolKey("base-mainnet", null);
const OPT_POOL = poolKey("opt-mainnet", null);
const ARB_POOL = poolKey("arb-mainnet", null);

let seq = 0;
function transfer(
  overrides: Partial<Transfer> & Pick<Transfer, "direction" | "amount" | "timestamp">,
): Transfer {
  seq += 1;
  return {
    id: `t${seq}`,
    transactionHash: `0x${seq.toString(16).padStart(64, "0")}`,
    network: "eth-mainnet",
    tokenAddress: null,
    symbol: "ETH",
    decimals: 18,
    ...overrides,
  };
}
const arrive = (amount: bigint, timestamp: string, more: Partial<Transfer> = {}) =>
  transfer({ direction: "in", amount, timestamp, ...more });
const send = (amount: bigint, timestamp: string, more: Partial<Transfer> = {}) =>
  transfer({ direction: "out", amount, timestamp, ...more });

const summary = (lots: Lot[] | undefined) =>
  (lots ?? []).map(l => [l.acquiredAt, l.amount, l.origin]);

const arrivalOf = (t: Transfer) => ({ network: t.network, transactionHash: t.transactionHash });
const arrivals = (lots: Lot[] | undefined) => (lots ?? []).map(l => [l.amount, l.arrival]);

// Two same-second bridges replay in transfer-id order unless the replay
// orders them itself, so their tests run once per id order.
const optimismIdFirst = ["Optimism's", "bridge-a", "bridge-b"] as const;
const arbitrumIdFirst = ["Arbitrum's", "bridge-b", "bridge-a"] as const;
const listedIds = ["listed", "bridge-a", "bridge-b", "bridge-c"] as const;
const reversedIds = ["reversed", "bridge-c", "bridge-b", "bridge-a"] as const;
const onBase = { network: "base-mainnet" } as const;

describe("replayLots", () => {
  it("keeps the purchase date of what a send leaves in the oldest Lot", () => {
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

  it("splits the next Lot when a send takes more than the oldest one holds", () => {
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

  it("takes a carry's 1% shortfall off the oldest sent Lot", () => {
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

  it("sends a carried Lot dated between the Lots already there in date order", () => {
    const lots = replayLots([
      arrive(ETH, "2024-01-01T00:00:00Z", onBase),
      arrive(ETH, "2024-03-01T00:00:00Z"),
      arrive(ETH, "2024-05-01T00:00:00Z", onBase),
      send(ETH, sent),
      bridged(ETH, "2024-06-01T12:10:00Z"),
      send((3n * ETH) / 2n, "2024-07-01T00:00:00Z", onBase),
    ]);

    expect(summary(lots.get(BASE_POOL))).toEqual([
      ["2024-03-01T00:00:00Z", ETH / 2n, "bridge"],
      ["2024-05-01T00:00:00Z", ETH, "transfer"],
    ]);
  });

  // Bug: a send in the same block as a carried arrival spent the newer Lot
  // first and left the carried Lot's older date behind.
  it("lets a send in the same block as a carried arrival spend the carried, older Lot", () => {
    const lots = replayLots([
      arrive(ETH, "2024-01-01T00:00:00Z"),
      bridged(ETH, "2024-03-01T00:00:00Z"),
      send(ETH, "2024-06-01T11:59:00Z"),
      bridged(ETH, "2024-06-01T12:00:00Z"),
      send(ETH, "2024-06-01T12:00:00Z", { network: "base-mainnet" }),
    ]);

    expect(summary(lots.get(BASE_POOL))).toEqual([["2024-03-01T00:00:00Z", ETH, "transfer"]]);
  });

  // Bug: of two sends in one block, the bridged one ran first and took the
  // oldest Lot, so the carried date could be early (ADR-0007: dates err late).
  it("carries the newer Lot when a bridge and another send share a block", () => {
    const lots = replayLots([
      arrive(ETH, "2024-01-01T00:00:00Z"),
      arrive(ETH, "2024-06-01T00:00:00Z"),
      send(ETH, "2024-09-01T12:00:00Z"),
      send(ETH, "2024-09-01T12:00:00Z"),
      bridged(ETH, "2024-09-01T12:05:00Z"),
    ]);

    expect(summary(lots.get(BASE_POOL))).toEqual([["2024-06-01T00:00:00Z", ETH, "bridge"]]);
  });

  // Bug: where a carried arrival landed, the sends in its block ran by id, so
  // the onward bridge took the oldest Lot (ADR-0007: dates err late).
  it("carries the newer Lot onward when a two-hop bridge shares a block with another send", () => {
    const lots = replayLots([
      arrive(ETH, "2024-01-01T00:00:00Z", { network: "base-mainnet" }),
      arrive(ETH, "2024-03-01T00:00:00Z"),
      send(ETH, "2024-09-01T11:59:00Z"),
      bridged(ETH, "2024-09-01T12:00:00Z"),
      send(ETH, "2024-09-01T12:00:00Z", { network: "base-mainnet" }),
      send(ETH, "2024-09-01T12:00:00Z", { network: "base-mainnet" }),
      arrive(ETH, "2024-09-01T12:05:00Z", { network: "opt-mainnet" }),
    ]);

    expect(summary(lots.get(poolKey("opt-mainnet", null)))).toEqual([
      ["2024-03-01T00:00:00Z", ETH, "bridge"],
    ]);
  });

  // Bug: when an onward bridge's send and arrival shared the second its
  // carried arrival landed in, the arrival ran before the send and was dated
  // on arrival, losing the purchase date the bridge carries (ADR-0007).
  it("carries the dates onward when an onward bridge lands in the same second as the hop before", () => {
    const lots = replayLots([
      arrive(ETH, "2024-01-01T00:00:00Z", { network: "base-mainnet" }),
      arrive(2n * ETH, "2024-03-01T00:00:00Z"),
      send(2n * ETH, "2024-09-01T11:59:00Z"),
      bridged(2n * ETH, "2024-09-01T12:00:00Z"),
      send(ETH, "2024-09-01T12:00:00Z", { network: "base-mainnet" }),
      arrive(ETH, "2024-09-01T12:00:00Z", { network: "opt-mainnet" }),
    ]);

    expect(summary(lots.get(poolKey("opt-mainnet", null)))).toEqual([
      ["2024-01-01T00:00:00Z", ETH, "bridge"],
    ]);
    expect(summary(lots.get(BASE_POOL))).toEqual([["2024-03-01T00:00:00Z", 2n * ETH, "bridge"]]);
  });

  // Bug: two Networks bridging to each other in one second have no order, and
  // the arbitrary pick carried the older date to one of them; ADR-0007 asks
  // for the later date, so both arrivals are dated on arrival.
  it("dates both arrivals on arrival when two Networks bridge to each other in the same second", () => {
    const at = "2024-09-01T12:00:00Z";
    const lots = replayLots([
      arrive(ETH, "2024-01-01T00:00:00Z"),
      arrive(ETH, "2024-03-01T00:00:00Z", { network: "base-mainnet" }),
      send(ETH, at),
      bridged(ETH, at),
      send(ETH, at, { network: "base-mainnet" }),
      arrive(ETH, at),
    ]);

    expect(summary(lots.get(BASE_POOL))).toEqual([[at, ETH, "transfer"]]);
    expect(summary(lots.get(ETH_POOL))).toEqual([[at, ETH, "transfer"]]);
  });

  // Bug: in a second where a carry landed on a Network that already held a
  // Lot, a bridge onward took the carry's older date, although it may have
  // left before the carry arrived (ADR-0007: dates err late).
  it("dates on arrival what a same-second onward bridge takes from the carry", () => {
    const at = "2024-09-01T12:00:00Z";
    const lots = replayLots([
      arrive(2n * ETH, "2024-01-01T00:00:00Z"),
      arrive(ETH, "2024-03-01T00:00:00Z", { network: "base-mainnet" }),
      send(2n * ETH, "2024-09-01T11:59:00Z"),
      bridged(2n * ETH, at),
      send(ETH / 2n, at, { network: "base-mainnet" }),
      send(ETH, at, { network: "base-mainnet" }),
      arrive(ETH, "2024-09-01T12:05:00Z", { network: "opt-mainnet" }),
    ]);

    expect(summary(lots.get(OPT_POOL))).toEqual([["2024-09-01T12:05:00Z", ETH, "transfer"]]);
    expect(summary(lots.get(BASE_POOL))).toEqual([
      ["2024-01-01T00:00:00Z", ETH / 2n, "bridge"],
      ["2024-03-01T00:00:00Z", ETH, "transfer"],
    ]);
  });

  it("keeps the held Lot's date for the part of a same-second onward bridge it covers", () => {
    const at = "2024-09-01T12:00:00Z";
    const lots = replayLots([
      arrive(ETH, "2024-01-01T00:00:00Z", { network: "base-mainnet" }),
      arrive(2n * ETH, "2024-03-01T00:00:00Z"),
      send(2n * ETH, "2024-09-01T11:59:00Z"),
      bridged(2n * ETH, at),
      send(2n * ETH, at, { network: "base-mainnet" }),
      arrive((2n * ETH * 99n) / 100n, "2024-09-01T12:05:00Z", { network: "opt-mainnet" }),
    ]);

    expect(summary(lots.get(OPT_POOL))).toEqual([
      ["2024-01-01T00:00:00Z", (98n * ETH) / 100n, "bridge"],
      ["2024-09-01T12:05:00Z", ETH, "transfer"],
    ]);
  });

  it("carries the date through three hops within one second when no hop held anything else", () => {
    const at = "2024-09-01T12:00:00Z";
    const lots = replayLots([
      arrive(ETH, "2024-01-01T00:00:00Z"),
      send(ETH, at),
      bridged(ETH, at),
      send(ETH, at, { network: "base-mainnet" }),
      arrive(ETH, at, { network: "opt-mainnet" }),
      send(ETH, at, { network: "opt-mainnet" }),
      arrive(ETH, at, { network: "arb-mainnet" }),
    ]);

    expect(summary(lots.get(poolKey("arb-mainnet", null)))).toEqual([
      ["2024-01-01T00:00:00Z", ETH, "bridge"],
    ]);
  });

  // Bug: two carries landing on Base in one second counted as one, so a
  // bridge onward that second took the January carry's date, although it may
  // have left when only the March carry had arrived.
  it("dates on arrival what a same-second onward bridge takes from two carries", () => {
    const at = "2024-09-01T12:00:00Z";
    const lots = replayLots([
      arrive(ETH, "2024-01-01T00:00:00Z"),
      arrive(ETH, "2024-03-01T00:00:00Z", { network: "arb-mainnet" }),
      send(ETH, "2024-09-01T11:58:00Z", { network: "arb-mainnet" }),
      send(ETH, "2024-09-01T11:59:00Z"),
      bridged(ETH, at),
      bridged(ETH, at),
      send(ETH, at, { network: "base-mainnet" }),
      arrive(ETH, "2024-09-01T12:05:00Z", { network: "opt-mainnet" }),
    ]);

    expect(summary(lots.get(OPT_POOL))).toEqual([["2024-09-01T12:05:00Z", ETH, "transfer"]]);
  });

  // Bug: two bridges leaving Base in the second a carry landed ran in
  // transfer-id order, so the one listed first took the January Lot although
  // the other may have left first (ADR-0007: dates err late).
  it.each([optimismIdFirst, arbitrumIdFirst])(
    "dates same-second bridges leaving a carry's Network as if each left last when %s id sorts first",
    (_first, toOptimism, toArbitrum) => {
      const at = "2024-09-01T12:00:00Z";
      const lots = replayLots([
        arrive(2n * ETH, "2024-01-01T00:00:00Z", onBase),
        arrive(2n * ETH, "2024-03-01T00:00:00Z"),
        send(2n * ETH, "2024-09-01T11:59:00Z"),
        bridged(2n * ETH, at),
        send(ETH, at, { ...onBase, id: toOptimism }),
        send(2n * ETH, at, { ...onBase, id: toArbitrum }),
        arrive(ETH, "2024-09-01T12:05:00Z", { network: "opt-mainnet" }),
        arrive(2n * ETH, "2024-09-01T12:06:00Z", { network: "arb-mainnet" }),
      ]);

      expect(summary(lots.get(OPT_POOL))).toEqual([["2024-09-01T12:05:00Z", ETH, "transfer"]]);
      expect(summary(lots.get(ARB_POOL))).toEqual([
        ["2024-01-01T00:00:00Z", ETH, "bridge"],
        ["2024-09-01T12:06:00Z", ETH, "transfer"],
      ]);
      expect(summary(lots.get(BASE_POOL))).toEqual([["2024-03-01T00:00:00Z", ETH, "bridge"]]);
    },
  );

  it.each([optimismIdFirst, arbitrumIdFirst])(
    "carries the newest units of what same-second bridges take together when %s id sorts first",
    (_first, toOptimism, toArbitrum) => {
      const at = "2024-10-01T12:00:00Z";
      const lots = replayLots([
        arrive(ETH, "2024-01-01T00:00:00Z", onBase),
        arrive(ETH, "2024-03-01T00:00:00Z", onBase),
        arrive(ETH, "2024-06-01T00:00:00Z", onBase),
        arrive(ETH, "2024-09-01T00:00:00Z", onBase),
        send(ETH, at, { ...onBase, id: toOptimism }),
        send(2n * ETH, at, { ...onBase, id: toArbitrum }),
        arrive(ETH, "2024-10-01T12:05:00Z", { network: "opt-mainnet" }),
        arrive((2n * ETH * 99n) / 100n, "2024-10-01T12:06:00Z", { network: "arb-mainnet" }),
      ]);

      expect(summary(lots.get(OPT_POOL))).toEqual([["2024-06-01T00:00:00Z", ETH, "bridge"]]);
      expect(summary(lots.get(ARB_POOL))).toEqual([
        ["2024-03-01T00:00:00Z", (98n * ETH) / 100n, "bridge"],
        ["2024-06-01T00:00:00Z", ETH, "bridge"],
      ]);
      expect(summary(lots.get(BASE_POOL))).toEqual([["2024-09-01T00:00:00Z", ETH, "transfer"]]);
    },
  );

  it.each([listedIds, reversedIds])(
    "carries the newest units to each of three same-second bridges with ids in %s order",
    (_order, first, second, third) => {
      const at = "2024-10-01T12:00:00Z";
      const lots = replayLots([
        arrive(ETH, "2024-01-01T00:00:00Z", onBase),
        arrive(ETH, "2024-03-01T00:00:00Z", onBase),
        arrive(ETH, "2024-06-01T00:00:00Z", onBase),
        send(ETH, at, { ...onBase, id: first }),
        send(ETH, at, { ...onBase, id: second }),
        send(ETH, at, { ...onBase, id: third }),
        arrive(ETH, "2024-10-01T12:05:00Z", { network: "opt-mainnet" }),
        arrive(ETH, "2024-10-01T12:06:00Z", { network: "arb-mainnet" }),
        arrive(ETH, "2024-10-01T12:07:00Z"),
      ]);

      for (const pool of [OPT_POOL, ARB_POOL, ETH_POOL]) {
        expect(summary(lots.get(pool))).toEqual([["2024-06-01T00:00:00Z", ETH, "bridge"]]);
      }
      expect(summary(lots.get(BASE_POOL))).toEqual([]);
    },
  );

  it.each([listedIds, reversedIds])(
    "dates on arrival what same-second bridges send beyond the Network's Lots with ids in %s order",
    (_order, first, second) => {
      const at = "2024-10-01T12:00:00Z";
      const lots = replayLots([
        arrive(ETH, "2024-01-01T00:00:00Z", onBase),
        send(ETH, at, { ...onBase, id: first }),
        send(ETH, at, { ...onBase, id: second }),
        arrive(ETH, "2024-10-01T12:05:00Z", { network: "opt-mainnet" }),
        arrive(ETH, "2024-10-01T12:06:00Z", { network: "arb-mainnet" }),
      ]);

      expect(summary(lots.get(OPT_POOL))).toEqual([["2024-10-01T12:05:00Z", ETH, "transfer"]]);
      expect(summary(lots.get(ARB_POOL))).toEqual([["2024-10-01T12:06:00Z", ETH, "transfer"]]);
    },
  );

  it.each([optimismIdFirst, arbitrumIdFirst])(
    "carries one carry's dates onward through same-second bridges when %s id sorts first",
    (_first, toOptimism, toArbitrum) => {
      const at = "2024-09-01T12:00:00Z";
      const lots = replayLots([
        arrive(ETH, "2024-01-01T00:00:00Z"),
        arrive(2n * ETH, "2024-03-01T00:00:00Z"),
        send(3n * ETH, "2024-09-01T11:59:00Z"),
        bridged(3n * ETH, at),
        send(ETH, at, { ...onBase, id: toOptimism }),
        send(2n * ETH, at, { ...onBase, id: toArbitrum }),
        arrive(ETH, "2024-09-01T12:05:00Z", { network: "opt-mainnet" }),
        arrive(2n * ETH, "2024-09-01T12:06:00Z", { network: "arb-mainnet" }),
      ]);

      expect(summary(lots.get(OPT_POOL))).toEqual([["2024-03-01T00:00:00Z", ETH, "bridge"]]);
      expect(summary(lots.get(ARB_POOL))).toEqual([["2024-03-01T00:00:00Z", 2n * ETH, "bridge"]]);
    },
  );

  // Bug: the carry's January units sat first in the bridges' take, so each
  // bridge's newest share skipped them and both carried February, although
  // leaving before the carry landed the second bridge would take March.
  it.each([optimismIdFirst, arbitrumIdFirst])(
    "dates on arrival what same-second bridges take while a carry older than the Network's Lots lands when %s id sorts first",
    (_first, toOptimism, toArbitrum) => {
      const at = "2024-09-01T12:00:00Z";
      const lots = replayLots([
        arrive(ETH, "2024-01-01T00:00:00Z"),
        arrive(ETH, "2024-02-01T00:00:00Z", onBase),
        arrive(ETH, "2024-03-01T00:00:00Z", onBase),
        arrive(ETH, "2024-04-01T00:00:00Z", onBase),
        send(ETH, "2024-09-01T11:59:00Z"),
        bridged(ETH, at),
        send(ETH, at, { ...onBase, id: toOptimism }),
        send(ETH, at, { ...onBase, id: toArbitrum }),
        arrive(ETH, "2024-09-01T12:05:00Z", { network: "opt-mainnet" }),
        arrive(ETH, "2024-09-01T12:06:00Z", { network: "arb-mainnet" }),
      ]);

      expect(summary(lots.get(OPT_POOL))).toEqual([["2024-09-01T12:05:00Z", ETH, "transfer"]]);
      expect(summary(lots.get(ARB_POOL))).toEqual([["2024-09-01T12:06:00Z", ETH, "transfer"]]);
    },
  );

  // Bug: each sent Lot was rescaled on its own, so the fractions of a unit
  // they left behind became a new Lot dated on arrival.
  it("carries every unit when the arrival has fewer decimals than the send", () => {
    const unit = 10n ** 18n;
    const onEth = { symbol: "USDT", tokenAddress: "0x0000000000000000000000000000000000000001" };
    const onBase = { symbol: "USDT", tokenAddress: "0x0000000000000000000000000000000000000002" };
    const lots = replayLots([
      arrive(unit + 500_000_000_000n, "2024-01-01T00:00:00Z", onEth),
      arrive(2n * unit + 500_000_000_000n, "2024-02-01T00:00:00Z", onEth),
      send(3n * unit + 1_000_000_000_000n, sent, onEth),
      bridged(3_000_001n, "2024-06-01T13:00:00Z", { ...onBase, decimals: 6 }),
    ]);

    expect(summary(lots.get(poolKey("base-mainnet", onBase.tokenAddress)))).toEqual([
      ["2024-01-01T00:00:00Z", 1_000_000n, "bridge"],
      ["2024-02-01T00:00:00Z", 2_000_001n, "bridge"],
    ]);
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

// Intent: the lot-explorer-links contract, AC-1 — each dated Lot names the
// arrival whose time is its purchase date, so its explorer link shows that date.
describe("replayLots arrivals", () => {
  it("names a Lot's own arrival when it arrived by transfer", () => {
    const bought = arrive(ETH, "2024-01-01T00:00:00Z", { network: "matic-mainnet" });

    const lots = replayLots([bought]);

    expect(arrivals(lots.get(poolKey("matic-mainnet", null)))).toEqual([
      [ETH, { network: "matic-mainnet", transactionHash: bought.transactionHash }],
    ]);
  });

  it("names the Ethereum arrival for a Lot carried from Ethereum to Base", () => {
    const bought = arrive(ETH, "2024-01-01T00:00:00Z");

    const lots = replayLots([
      bought,
      send(ETH, "2024-06-01T12:00:00Z"),
      arrive(ETH, "2024-06-01T12:10:00Z", onBase),
    ]);

    expect(arrivals(lots.get(BASE_POOL))).toEqual([[ETH, arrivalOf(bought)]]);
  });

  it("names the first arrival for a Lot carried Ethereum to Base to Optimism", () => {
    const bought = arrive(ETH, "2024-01-01T00:00:00Z");

    const lots = replayLots([
      bought,
      send(ETH, "2024-06-01T12:00:00Z"),
      arrive(ETH, "2024-06-01T12:10:00Z", onBase),
      send(ETH, "2024-07-01T12:00:00Z", onBase),
      arrive(ETH, "2024-07-01T12:10:00Z", { network: "opt-mainnet" }),
    ]);

    expect(arrivals(lots.get(OPT_POOL))).toEqual([[ETH, arrivalOf(bought)]]);
  });

  it("names each sent Lot's own arrival when a carry takes two Lots", () => {
    const first = arrive(ETH, "2024-01-01T00:00:00Z");
    const second = arrive(ETH, "2024-03-01T00:00:00Z", { network: "opt-mainnet" });

    const lots = replayLots([
      first,
      send(ETH, "2024-02-01T12:00:00Z"),
      arrive(ETH, "2024-02-01T12:10:00Z", { network: "opt-mainnet" }),
      second,
      send(2n * ETH, "2024-06-01T12:00:00Z", { network: "opt-mainnet" }),
      arrive(2n * ETH, "2024-06-01T12:10:00Z", onBase),
    ]);

    expect(arrivals(lots.get(BASE_POOL))).toEqual([
      [ETH, arrivalOf(first)],
      [ETH, arrivalOf(second)],
    ]);
  });

  it("names the carry's own arrival for the part its send's Lots cannot cover", () => {
    const bought = arrive(ETH / 2n, "2024-01-01T00:00:00Z");
    const carry = arrive(ETH, "2024-06-01T13:00:00Z", onBase);

    const lots = replayLots([bought, send(ETH, "2024-06-01T12:00:00Z"), carry]);

    expect(arrivals(lots.get(BASE_POOL))).toEqual([
      [ETH / 2n, arrivalOf(bought)],
      [ETH / 2n, { network: "base-mainnet", transactionHash: carry.transactionHash }],
    ]);
  });

  it("names the arrival of a Lot a carry takes only part of", () => {
    const bought = arrive(2n * ETH, "2024-01-01T00:00:00Z");

    const lots = replayLots([
      bought,
      send(ETH, "2024-06-01T12:00:00Z"),
      arrive(ETH, "2024-06-01T12:10:00Z", onBase),
    ]);

    expect(arrivals(lots.get(BASE_POOL))).toEqual([[ETH, arrivalOf(bought)]]);
  });

  it("keeps the arrival of what a send leaves in a split Lot", () => {
    const bought = arrive(10n, "2024-01-01T00:00:00Z");

    const lots = replayLots([bought, send(4n, "2024-04-01T00:00:00Z")]);

    expect(arrivals(lots.get(ETH_POOL))).toEqual([[6n, arrivalOf(bought)]]);
  });

  it("keeps the arrival of a Lot the squaring trims", () => {
    const older = arrive(ETH, "2024-01-01T00:00:00Z");
    const newer = arrive(ETH, "2024-03-01T00:00:00Z");

    const squared = squaredLots([older, newer], new Map([[ETH_POOL, (3n * ETH) / 2n]]));

    expect(arrivals(squared.get(ETH_POOL)?.lots)).toEqual([
      [ETH / 2n, arrivalOf(older)],
      [ETH, arrivalOf(newer)],
    ]);
  });
});

describe("squareWithBalance", () => {
  const heldLot = (acquiredAt: string, amount: bigint): Lot => ({
    acquiredAt,
    amount,
    origin: "transfer",
    arrival: { network: "eth-mainnet", transactionHash: `0x${"0".repeat(63)}1` },
  });
  const lots = (): Lot[] => [
    heldLot("2024-01-01T00:00:00Z", 6n * ETH),
    heldLot("2024-03-01T00:00:00Z", 5n * ETH),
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
  const nearlyOneEth = (): Lot[] => [heldLot("2024-01-01T00:00:00Z", 999_999_999n * 10n ** 9n)];

  it("ignores a difference just under one part in a billion of the balance", () => {
    const squared = squareWithBalance(nearlyOneEth(), ETH - 1n);

    expect(squared.unknownAmount).toBe(0n);
  });

  it("counts a difference of one part in a billion of the balance", () => {
    const squared = squareWithBalance(nearlyOneEth(), ETH);

    expect(squared.unknownAmount).toBe(10n ** 9n);
  });

  // The same threshold from the other side: Lots holding 1e9 wei more than a
  // 1 ETH balance.
  const overOneEth = (extra: bigint): Lot[] => [heldLot("2024-01-01T00:00:00Z", ETH + extra)];

  it("keeps a surplus just under one part in a billion of the balance", () => {
    const squared = squareWithBalance(overOneEth(10n ** 9n - 1n), ETH);

    expect(squared.lots[0]?.amount).toBe(ETH + 10n ** 9n - 1n);
  });

  it("takes a surplus of one part in a billion of the balance off the oldest Lot", () => {
    const squared = squareWithBalance(overOneEth(10n ** 9n), ETH);

    expect(squared.lots[0]?.amount).toBe(ETH);
  });
});

// Intent: the one-lot-function refactor contract, AC-2 to AC-4 — the surplus
// and the squaring read one balance map.
describe("squaredLots", () => {
  it("dates a bridge's arrival after the gas a pool holds beyond its balance", () => {
    const squared = squaredLots(
      [
        arrive(ETH, "2024-01-01T00:00:00Z"),
        arrive(ETH, "2024-02-01T00:00:00Z"),
        send(ETH, "2024-04-01T00:00:00Z"),
        arrive(ETH, "2024-04-01T00:05:00Z", { network: "base-mainnet" }),
      ],
      new Map([
        [ETH_POOL, (63n * ETH) / 64n],
        [BASE_POOL, ETH],
      ]),
    );

    expect(summary(squared.get(BASE_POOL)?.lots)).toEqual([
      ["2024-01-01T00:00:00Z", (63n * ETH) / 64n, "bridge"],
      ["2024-02-01T00:00:00Z", ETH / 64n, "bridge"],
    ]);
    expect(squared.get(BASE_POOL)?.unknownAmount).toBe(0n);
  });

  it("leaves nothing on the sending Network when gas took the rest of its balance", () => {
    const squared = squaredLots(
      [
        arrive(ETH, "2024-01-01T00:00:00Z"),
        send((63n * ETH) / 64n, "2024-04-01T00:00:00Z"),
        arrive((63n * ETH) / 64n, "2024-04-01T00:05:00Z", { network: "base-mainnet" }),
      ],
      new Map([
        [ETH_POOL, 0n],
        [BASE_POOL, (63n * ETH) / 64n],
      ]),
    );

    expect(summary(squared.get(BASE_POOL)?.lots)).toEqual([
      ["2024-01-01T00:00:00Z", (63n * ETH) / 64n, "bridge"],
    ]);
    expect(squared.get(ETH_POOL)).toEqual({ lots: [], unknownAmount: 0n });
  });

  it.each([listedIds, reversedIds])(
    "sets gas aside before same-second bridges take together with ids in %s order",
    (_order, first, second) => {
      const at = "2024-10-01T12:00:00Z";
      const squared = squaredLots(
        [
          arrive(ETH, "2024-01-01T00:00:00Z", onBase),
          arrive(ETH, "2024-03-01T00:00:00Z", onBase),
          arrive(ETH, "2024-06-01T00:00:00Z", onBase),
          send(ETH, at, { ...onBase, id: first }),
          send(ETH, at, { ...onBase, id: second }),
          arrive(ETH, "2024-10-01T12:05:00Z", { network: "opt-mainnet" }),
          arrive(ETH, "2024-10-01T12:06:00Z", { network: "arb-mainnet" }),
        ],
        new Map([
          [BASE_POOL, (99n * ETH) / 100n],
          [OPT_POOL, ETH],
          [ARB_POOL, ETH],
        ]),
      );

      const bridgedLots = [
        ["2024-03-01T00:00:00Z", (99n * ETH) / 100n, "bridge"],
        ["2024-06-01T00:00:00Z", ETH / 100n, "bridge"],
      ];
      expect(summary(squared.get(OPT_POOL)?.lots)).toEqual(bridgedLots);
      expect(summary(squared.get(ARB_POOL)?.lots)).toEqual(bridgedLots);
      expect(summary(squared.get(BASE_POOL)?.lots)).toEqual([
        ["2024-06-01T00:00:00Z", (99n * ETH) / 100n, "transfer"],
      ]);
    },
  );

  it("returns a pool with a balance and no transfers as an unknown amount", () => {
    const squared = squaredLots([], new Map([[OPT_POOL, 3n * ETH]]));

    expect(squared.get(OPT_POOL)).toEqual({ lots: [], unknownAmount: 3n * ETH });
  });

  it("squares a pool missing from the balance map to no Lots", () => {
    const squared = squaredLots([arrive(ETH, "2024-01-01T00:00:00Z")], new Map());

    expect(squared.get(ETH_POOL)).toEqual({ lots: [], unknownAmount: 0n });
  });
});
