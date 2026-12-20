import { describe, it, expect } from "vitest";
import { getHoldings } from "@server/services/holdings.service";
import {
  createInMemoryBalanceSource,
  createInMemoryTransferSource,
  type Transfer,
} from "@server/providers";

// Intent: the approved tracker contract, AC-3 and AC-6 — Lots for each Token
// of the live Portfolio only, squared with today's balance, valued at today's
// price, and marked when the Network's history is too long.

const WALLET = "0x00000000000000000000000000000000000000aa";
const ETH = 10n ** 18n;
const SPAM = "0x00000000000000000000000000000000000000dd";

const token = (overrides: Partial<TokenDto> = {}): TokenDto => ({
  network: "eth-mainnet",
  tokenAddress: null,
  tokenBalance: 0.75,
  tokenMetadata: { symbol: "ETH", decimals: 18, name: "Ethereum", logo: null },
  tokenPrice: 2000,
  tokenValue: 1500,
  percentage: 0,
  ...overrides,
});

let seq = 0;
const transfer = (
  overrides: Partial<Transfer> & Pick<Transfer, "direction" | "amount" | "timestamp">,
): Transfer => {
  seq += 1;
  return {
    id: `t${seq}`,
    network: "eth-mainnet",
    tokenAddress: null,
    symbol: "ETH",
    decimals: 18,
    txHash: `0x${seq}`,
    ...overrides,
  };
};

describe("getHoldings", () => {
  it("values each Lot of a Portfolio Token at today's price, oldest first", async () => {
    const balances = createInMemoryBalanceSource([token()]);
    const transfers = createInMemoryTransferSource([
      transfer({ direction: "in", amount: ETH / 2n, timestamp: "2024-01-01T00:00:00Z" }),
      transfer({ direction: "in", amount: ETH / 4n, timestamp: "2024-03-01T00:00:00Z" }),
    ]);

    const holdings = await getHoldings(WALLET, balances, transfers);

    expect(holdings.tokens).toHaveLength(1);
    expect(holdings.tokens[0]).toMatchObject({
      network: "eth-mainnet",
      tokenAddress: null,
      historyTooLong: false,
    });
    expect(holdings.tokens[0]?.lots).toEqual([
      {
        acquiredAt: "2024-01-01T00:00:00Z",
        amount: 0.5,
        value: 1000,
        origin: "transfer",
        txHash: expect.any(String),
      },
      {
        acquiredAt: "2024-03-01T00:00:00Z",
        amount: 0.25,
        value: 500,
        origin: "transfer",
        txHash: expect.any(String),
      },
    ]);
  });

  it("shows units the history does not explain as a last Lot with no date", async () => {
    const balances = createInMemoryBalanceSource([token()]);
    const transfers = createInMemoryTransferSource([
      transfer({ direction: "in", amount: ETH / 2n, timestamp: "2024-01-01T00:00:00Z" }),
    ]);

    const holdings = await getHoldings(WALLET, balances, transfers);

    expect(holdings.tokens[0]?.lots.at(-1)).toEqual({
      acquiredAt: null,
      amount: 0.25,
      value: 500,
      origin: "unknown",
      txHash: null,
    });
  });

  it("gives no Lots and marks history too long for a Token on a truncated Network", async () => {
    const balances = createInMemoryBalanceSource([token(), token({ network: "base-mainnet" })]);
    const transfers = createInMemoryTransferSource(
      [
        transfer({
          direction: "in",
          amount: ETH,
          timestamp: "2024-01-01T00:00:00Z",
          network: "base-mainnet",
        }),
      ],
      ["base-mainnet"],
    );

    const holdings = await getHoldings(WALLET, balances, transfers);

    const base = holdings.tokens.find(t => t.network === "base-mainnet");
    expect(base).toMatchObject({ historyTooLong: true, lots: [] });
  });

  it("leaves out Tokens below the dust floor and on the blocklist", async () => {
    const balances = createInMemoryBalanceSource([
      token(),
      token({
        tokenAddress: SPAM,
        tokenMetadata: { symbol: "DUST", decimals: 18, name: "Dust", logo: null },
        tokenValue: 0.1,
      }),
      token({
        network: "matic-mainnet",
        tokenAddress: "0x0b91b07beb67333225a5ba0259d55aee10e3a578",
        tokenValue: 50,
      }),
    ]);
    const transfers = createInMemoryTransferSource([
      transfer({
        direction: "in",
        amount: ETH,
        timestamp: "2024-01-01T00:00:00Z",
        tokenAddress: SPAM,
      }),
    ]);

    const holdings = await getHoldings(WALLET, balances, transfers);

    expect(holdings.tokens.map(t => [t.network, t.tokenAddress])).toEqual([["eth-mainnet", null]]);
  });

  it("gives an empty answer for an empty Portfolio", async () => {
    const holdings = await getHoldings(
      WALLET,
      createInMemoryBalanceSource([]),
      createInMemoryTransferSource([]),
    );

    expect(holdings).toEqual({ tokens: [] });
  });
});
