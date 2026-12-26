import { describe, it, expect } from "vitest";
import { buildDemoLots } from "~/utils/demoLots";
import { DEMO_PORTFOLIO } from "~/utils/demoData";
import { lotCountdown } from "#shared/utils/holdingPeriod";

// Intent: the dashboard card contract, AC-6 — demo Lots square with the demo
// Portfolio, as the endpoint's Lots do, and show every state a row can take.
const NOW = new Date("2026-12-25T12:00:00Z");

// The kinds AC-6 lists for a Lot: its date state, and whether it was carried
// across Networks.
function stateOf(lot: LotDto): string[] {
  if (!lot.acquiredAt) return ["date unknown"];
  const { isLongTerm, daysLeft } = lotCountdown(lot.acquiredAt, NOW, "UTC");
  const date = isLongTerm ? "long-term" : daysLeft <= 90 ? "within 90 days" : "later";
  return lot.origin === "bridge" ? [date, "carried across networks"] : [date];
}

describe("buildDemoLots", () => {
  it("gives each dated demo Token Lots that add up to its demo balance", () => {
    const { tokens } = buildDemoLots(NOW.getTime());

    for (const token of DEMO_PORTFOLIO.tokens) {
      const label = `${token.network} ${token.tokenMetadata.symbol}`;
      const lots = tokens.find(
        t => t.network === token.network && t.tokenAddress === token.tokenAddress,
      );
      expect(lots, label).toBeDefined();
      if (!lots || lots.historyTooLong) continue;
      const sum = lots.lots.reduce((total, lot) => total + lot.amount, 0);
      expect(sum, label).toBeCloseTo(token.tokenBalance, 9);
    }
  });

  it("covers every state a Lot or a Token can take", () => {
    const { tokens } = buildDemoLots(NOW.getTime());

    const states = new Set(
      tokens.flatMap(token =>
        token.historyTooLong ? ["history too long"] : token.lots.flatMap(stateOf),
      ),
    );

    expect([...states].sort()).toEqual([
      "carried across networks",
      "date unknown",
      "history too long",
      "later",
      "long-term",
      "within 90 days",
    ]);
  });
});
