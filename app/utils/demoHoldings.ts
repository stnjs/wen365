// Client-side Lots backing demo mode, for the Tokens of DEMO_PORTFOLIO. Dated
// relative to today so the countdowns stay meaningful on any day.
import { DEMO_PORTFOLIO } from "~/utils/demoData";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

type DemoLot = { daysAgo: number | null; amount: number; origin: LotOrigin };

// Keyed by `network:symbol`. Amounts add up to each Token's demo balance.
const DEMO_LOTS: Record<string, DemoLot[] | "history too long"> = {
  "eth-mainnet:ETH": [
    { daysAgo: 540, amount: 3, origin: "swap" },
    { daysAgo: 300, amount: 2.5, origin: "swap" },
    { daysAgo: 20, amount: 2.9215, origin: "transfer" },
  ],
  "matic-mainnet:WETH": [{ daysAgo: 350, amount: 2.105, origin: "bridge" }],
  "arb-mainnet:USDC": [
    { daysAgo: 400, amount: 3000, origin: "bridge" },
    { daysAgo: 30, amount: 2200, origin: "swap" },
  ],
  "base-mainnet:ETH": [
    { daysAgo: 200, amount: 1, origin: "bridge" },
    { daysAgo: null, amount: 0.25, origin: "unknown" },
  ],
  "eth-mainnet:LINK": [{ daysAgo: 362, amount: 185.5, origin: "swap" }],
  "opt-mainnet:OP": [{ daysAgo: 120, amount: 320, origin: "transfer" }],
  "arb-mainnet:ARB": "history too long",
  "matic-mainnet:POL": [{ daysAgo: 700, amount: 520, origin: "swap" }],
};

export function buildDemoHoldings(now: number = Date.now()): HoldingsDto {
  return {
    tokens: DEMO_PORTFOLIO.tokens.map(token => {
      const lots = DEMO_LOTS[`${token.network}:${token.tokenMetadata.symbol}`] ?? [];
      const base = {
        network: token.network,
        tokenAddress: token.tokenAddress,
        tokenMetadata: token.tokenMetadata,
        tokenPrice: token.tokenPrice,
      };
      if (lots === "history too long") return { ...base, historyTooLong: true, lots: [] };
      return {
        ...base,
        historyTooLong: false,
        lots: lots.map(lot => ({
          acquiredAt:
            lot.daysAgo === null ? null : new Date(now - lot.daysAgo * MS_PER_DAY).toISOString(),
          amount: lot.amount,
          value: Math.round(lot.amount * token.tokenPrice * 100) / 100,
          origin: lot.origin,
          txHash: null,
        })),
      };
    }),
  };
}
