import { describe, it, expect } from "vitest";
import { getLots } from "@server/services/lots.service";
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
    ...overrides,
  };
};

describe("getLots", () => {
  it("values each Lot of a Portfolio Token at today's price, oldest first", async () => {
    const balances = createInMemoryBalanceSource([token()]);
    const transfers = createInMemoryTransferSource([
      transfer({ direction: "in", amount: ETH / 2n, timestamp: "2024-01-01T00:00:00Z" }),
      transfer({ direction: "in", amount: ETH / 4n, timestamp: "2024-03-01T00:00:00Z" }),
    ]);

    const lots = await getLots(WALLET, balances, transfers);

    expect(lots.tokens).toHaveLength(1);
    expect(lots.tokens[0]).toMatchObject({
      network: "eth-mainnet",
      tokenAddress: null,
      historyTooLong: false,
    });
    expect(lots.tokens[0]?.lots).toEqual([
      {
        acquiredAt: "2024-01-01T00:00:00Z",
        amount: 0.5,
        value: 1000,
        origin: "transfer",
      },
      {
        acquiredAt: "2024-03-01T00:00:00Z",
        amount: 0.25,
        value: 500,
        origin: "transfer",
      },
    ]);
  });

  it("shows units the history does not explain as a last Lot with no date", async () => {
    const balances = createInMemoryBalanceSource([token()]);
    const transfers = createInMemoryTransferSource([
      transfer({ direction: "in", amount: ETH / 2n, timestamp: "2024-01-01T00:00:00Z" }),
    ]);

    const lots = await getLots(WALLET, balances, transfers);

    expect(lots.tokens[0]?.lots.at(-1)).toEqual({
      acquiredAt: null,
      amount: 0.25,
      value: 500,
      origin: "unknown",
    });
  });

  it("marks a Token on a truncated Network as history too long, with no Lots", async () => {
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

    const lots = await getLots(WALLET, balances, transfers);

    const base = lots.tokens.find(t => t.network === "base-mainnet");
    expect(base).toMatchObject({ historyTooLong: true, lots: [] });
  });

  it("leaves out a Token below the dust floor", async () => {
    const balances = createInMemoryBalanceSource([
      token(),
      token({
        tokenAddress: SPAM,
        tokenMetadata: { symbol: "DUST", decimals: 18, name: "Dust", logo: null },
        tokenValue: 0.1,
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

    const lots = await getLots(WALLET, balances, transfers);

    expect(lots.tokens.map(t => [t.network, t.tokenAddress])).toEqual([["eth-mainnet", null]]);
  });

  it("leaves out a Token on the blocklist", async () => {
    const balances = createInMemoryBalanceSource([
      token(),
      token({
        network: "matic-mainnet",
        tokenAddress: "0x0b91b07beb67333225a5ba0259d55aee10e3a578",
        tokenValue: 50,
      }),
    ]);

    const lots = await getLots(WALLET, balances, createInMemoryTransferSource([]));

    expect(lots.tokens.map(t => [t.network, t.tokenAddress])).toEqual([["eth-mainnet", null]]);
  });

  it("gives an empty answer for an empty Portfolio", async () => {
    const lots = await getLots(
      WALLET,
      createInMemoryBalanceSource([]),
      createInMemoryTransferSource([]),
    );

    expect(lots).toEqual({ tokens: [] });
  });
});
