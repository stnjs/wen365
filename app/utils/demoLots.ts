// Lots backing demo mode for the Tokens of DEMO_PORTFOLIO, dated relative to
// today so every countdown stays meaningful whenever the demo is opened.
import { DEMO_PORTFOLIO } from "~/utils/demoData";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

interface DemoLot {
  /** Days before today; null for units the history does not explain. */
  daysAgo: number | null;
  amount: number;
  origin?: DatedLotOrigin;
}

// Keyed by `network:symbol`. A Lot's Long-term date is about 366 days after its
// purchase, so `daysAgo` 349 leaves about 17 days. Amounts add up to each
// Token's demo balance, as the endpoint's squaring guarantees for real Lots.
const DEMO_LOTS: Record<string, DemoLot[] | "history too long"> = {
  "eth-mainnet:ETH": [
    { daysAgo: 651, amount: 3.2 },
    { daysAgo: 349, amount: 2.5 },
    { daysAgo: 206, amount: 1.5 },
    { daysAgo: 108, amount: 0.8 },
    { daysAgo: 95, amount: 0.4215 },
  ],
  "matic-mainnet:WETH": [
    { daysAgo: 325, amount: 1.4 },
    { daysAgo: 129, amount: 0.705 },
  ],
  // Both Arbitrum Tokens: a Network over the page cap marks each of its Tokens.
  "arb-mainnet:USDC": "history too long",
  "base-mainnet:ETH": [{ daysAgo: 673, amount: 1.25, origin: "bridge" }],
  "eth-mainnet:LINK": [
    { daysAgo: 390, amount: 65 },
    { daysAgo: 332, amount: 120.5 },
  ],
  "opt-mainnet:OP": [{ daysAgo: 411, amount: 320 }],
  "arb-mainnet:ARB": "history too long",
  "matic-mainnet:POL": [
    { daysAgo: 267, amount: 310 },
    { daysAgo: null, amount: 210 },
  ],
};

function toLot(lot: DemoLot, tokenPrice: number, now: number): LotDto {
  const value = Math.round(lot.amount * tokenPrice * 100) / 100;
  if (lot.daysAgo === null)
    return { acquiredAt: null, origin: "unknown", amount: lot.amount, value };
  return {
    acquiredAt: new Date(now - lot.daysAgo * MS_PER_DAY).toISOString(),
    origin: lot.origin ?? "transfer",
    amount: lot.amount,
    value,
    arrival: null,
  };
}

export function buildDemoLots(now: number = Date.now()): LotsDto {
  return {
    tokens: DEMO_PORTFOLIO.tokens.map((token): TokenLotsDto => {
      const base = {
        network: token.network,
        tokenAddress: token.tokenAddress,
        tokenMetadata: token.tokenMetadata,
        tokenPrice: token.tokenPrice,
        tokenBalance: token.tokenBalance,
        tokenValue: token.tokenValue,
      };
      const lots = DEMO_LOTS[`${token.network}:${token.tokenMetadata.symbol}`] ?? [];
      if (lots === "history too long") return { ...base, historyTooLong: true };
      return {
        ...base,
        historyTooLong: false,
        lots: lots.map(lot => toLot(lot, token.tokenPrice, now)),
      };
    }),
  };
}
