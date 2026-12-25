import { describe, it, expect } from "vitest";
import { buildDemoLots } from "~/utils/demoLots";
import { DEMO_PORTFOLIO } from "~/utils/demoData";
import { lotCountdown } from "#shared/utils/holdingPeriod";

// Intent: the dashboard card contract, AC-6 — demo Lots square with the demo
// Portfolio, as the endpoint's Lots do, and show every state a row can take.
const NOW = new Date("2026-12-25T12:00:00Z");

describe("buildDemoLots", () => {
  it("gives each dated demo Token Lots that add up to its demo balance", () => {
    const { tokens } = buildDemoLots(NOW.getTime());

    for (const token of DEMO_PORTFOLIO.tokens) {
      const lots = tokens.find(
        t => t.network === token.network && t.tokenAddress === token.tokenAddress,
      );
      if (!lots || lots.historyTooLong) continue;
      const sum = lots.lots.reduce((total, lot) => total + lot.amount, 0);
      expect(sum, `${token.network} ${token.tokenMetadata.symbol}`).toBeCloseTo(
        token.tokenBalance,
        9,
      );
    }
  });

  it("covers every state a Lot or a Token can take", () => {
    const { tokens } = buildDemoLots(NOW.getTime());
    const lots = tokens.flatMap(t => (t.historyTooLong ? [] : t.lots));
    const daysLeft = lots.flatMap(lot =>
      lot.acquiredAt ? [lotCountdown(lot.acquiredAt, NOW, "UTC").daysLeft] : [],
    );

    expect(daysLeft.some(d => d >= 1 && d <= 90)).toBe(true);
    expect(daysLeft.some(d => d > 90)).toBe(true);
    expect(daysLeft.some(d => d === 0)).toBe(true);
    expect(lots.some(lot => lot.origin === "bridge")).toBe(true);
    expect(lots.some(lot => lot.acquiredAt === null)).toBe(true);
    expect(tokens.some(t => t.historyTooLong)).toBe(true);
  });
});
