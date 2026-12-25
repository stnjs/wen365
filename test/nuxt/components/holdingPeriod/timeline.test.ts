import { describe, it, expect } from "vitest";
import { upcomingLots, viewTokens } from "~/components/holdingPeriod/holdingPeriodView";
import {
  formatMarkDate,
  formatMarkDaysLeft,
  placeMarks,
  timelineAxis,
  timelineLanes,
  timelineMarks,
} from "~/components/holdingPeriod/timeline";

// Intent: the dashboard card contract, AC-3 — the timeline's axis runs from
// today across the next 12 months, one lane per Token and Network; Lots of one
// Token and Network turning long-term in the same month share a mark with
// their date range, summed amount and value and a count; marks within 90 days
// are amber.
//
// Instants sit at local noon, so each calendar date is the one written in any
// time zone the runner uses. Today is 25 Dec 2026.
const TODAY = new Date("2026-12-25T12:00:00");
const localNoon = (date: string) => new Date(`${date}T12:00:00`).toISOString();

const dated = (purchaseDate: string, amount: number, value: number): LotDto => ({
  acquiredAt: localNoon(purchaseDate),
  origin: "transfer",
  amount,
  value,
});

const ETH = { tokenAddress: null, symbol: "ETH", name: "Ethereum" };
const LINK = {
  tokenAddress: "0x514910771af9ca656af840dff83e8264ecf986ca",
  symbol: "LINK",
  name: "Chainlink",
};

function token(
  network: NetworkId,
  lots: LotDto[],
  {
    tokenAddress,
    symbol,
    name,
  }: { tokenAddress: string | null; symbol: string; name: string } = ETH,
): TokenLotsDto {
  return {
    network,
    tokenAddress,
    tokenMetadata: { symbol, name, decimals: 18, logo: null },
    tokenPrice: 100,
    tokenBalance: lots.reduce((sum, lot) => sum + lot.amount, 0),
    tokenValue: lots.reduce((sum, lot) => sum + lot.value, 0),
    historyTooLong: false,
    lots,
  };
}

const marksOf = (tokens: TokenLotsDto[]) => timelineMarks(upcomingLots(viewTokens(tokens, TODAY)));

describe("timeline", () => {
  it("groups a Token's Lots on one Network by the month they turn long-term", () => {
    const marks = marksOf([
      token("eth-mainnet", [
        dated("2026-01-10", 1, 100),
        dated("2026-01-27", 0.5, 50),
        dated("2026-02-03", 0.25, 25),
      ]),
      token("base-mainnet", [dated("2026-01-19", 2, 200)]),
    ]);

    expect(
      marks.map(mark => ({
        network: mark.token.network,
        date: formatMarkDate(mark),
        daysLeft: formatMarkDaysLeft(mark),
        amount: mark.amount,
        value: mark.value,
        count: mark.count,
      })),
    ).toEqual([
      {
        network: "eth-mainnet",
        date: "Jan 11–28",
        daysLeft: "17–34 days left",
        amount: 1.5,
        value: 150,
        count: 2,
      },
      {
        network: "base-mainnet",
        date: "Jan 20",
        daysLeft: "26 days left",
        amount: 2,
        value: 200,
        count: 1,
      },
      {
        network: "eth-mainnet",
        date: "Feb 4",
        daysLeft: "41 days left",
        amount: 0.25,
        value: 25,
        count: 1,
      },
    ]);
  });

  it("gives each Token and Network one lane, soonest first", () => {
    const lanes = timelineLanes(
      marksOf([
        token("base-mainnet", [dated("2026-06-01", 2, 200)]),
        token("eth-mainnet", [dated("2026-01-10", 1, 100), dated("2026-02-03", 0.25, 25)]),
        token("eth-mainnet", [dated("2026-03-01", 10, 150)], LINK),
      ]),
    );

    expect(
      lanes.map(lane => [lane.token.network, lane.token.tokenMetadata.symbol, lane.marks.length]),
    ).toEqual([
      ["eth-mainnet", "ETH", 2],
      ["eth-mainnet", "LINK", 1],
      ["base-mainnet", "ETH", 1],
    ]);
  });

  it.each([
    ["2026-03-24", "soon"],
    ["2026-03-25", "later"],
  ])("colors the mark of a Lot bought on %s as %s", (purchaseDate, status) => {
    const [mark] = marksOf([token("eth-mainnet", [dated(purchaseDate, 1, 100)])]);

    expect(mark?.status).toBe(status);
  });

  it("ticks the first day of each of the next 12 months and ends on the 13th", () => {
    const axis = timelineAxis("2026-12-25");

    expect(axis.ticks.at(0)).toEqual({ label: "Jan", year: "2027", at: 7 });
    expect(axis.ticks.at(1)).toEqual({ label: "Feb", at: 38 });
    expect(axis.ticks.at(-1)).toEqual({ label: "Dec", at: 341 });
    expect(axis.ticks).toHaveLength(12);
    expect(axis.spanDays).toBe(372);
  });

  it("puts the year on the first tick and on January", () => {
    const axis = timelineAxis("2026-06-15");

    expect(axis.ticks.flatMap(tick => (tick.year ? [`${tick.label} ${tick.year}`] : []))).toEqual([
      "Jul 2026",
      "Jan 2027",
    ]);
  });

  it("moves a label to the next row when it would overlap the one before", () => {
    const marks = marksOf([
      token("eth-mainnet", [
        dated("2026-01-10", 1, 100),
        dated("2026-02-03", 1, 100),
        dated("2026-06-01", 1, 100),
      ]),
    ]);

    const placed = placeMarks(marks, 372, 0.2);

    expect(placed.map(p => p.row)).toEqual([0, 1, 0]);
  });

  it("puts a label near the axis's end on the left of its dot", () => {
    const marks = marksOf([token("eth-mainnet", [dated("2026-11-01", 1, 100)])]);

    const [placed] = placeMarks(marks, 372, 0.2);

    expect(placed?.flipped).toBe(true);
  });
});
