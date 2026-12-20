import { describe, it, expect, vi, beforeEach } from "vitest";
import { getPortfolio } from "@server/services/portfolio.service";
import { createAlchemyBalanceSource } from "@server/providers/alchemy";
import { createSnapshot } from "@server/services/snapshot.service";
import { createInMemoryWalletRepo } from "@server/repos/wallet.inmemory";
import { createInMemorySnapshotRepo } from "@server/repos/snapshot.inmemory";
import { createInMemoryBalanceSource } from "@server/providers";
import { RECORDED_ADDRESS, RECORDED_PAGES } from "../../factories/alchemyPages";

// Expected values were produced by running getPortfolio on main before the
// BalanceSource port existed (contract AC-2), then typed here.
const EXPECTED_TOKENS: TokenDto[] = [
  {
    network: "eth-mainnet",
    tokenAddress: null,
    tokenBalance: 2,
    tokenMetadata: {
      symbol: "ETH",
      decimals: 18,
      name: "Ethereum",
      logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png",
    },
    tokenPrice: 3000,
    tokenValue: 6000,
    percentage: 95.24,
  },
  {
    network: "opt-mainnet",
    tokenAddress: "0x4200000000000000000000000000000000000042",
    tokenBalance: 100,
    tokenMetadata: { symbol: "OP", decimals: 18, name: "Optimism", logo: null },
    tokenPrice: 2.5,
    tokenValue: 250,
    percentage: 3.97,
  },
  {
    network: "base-mainnet",
    tokenAddress: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
    tokenBalance: 50,
    tokenMetadata: { symbol: "USDC", decimals: 6, name: "USD Coin", logo: null },
    tokenPrice: 1,
    tokenValue: 50,
    percentage: 0.79,
  },
];

const EXPECTED_PORTFOLIO = {
  totalValue: 6300,
  totalValueChange24h: null,
  totalValueChangePercent24h: null,
  tokens: EXPECTED_TOKENS,
};

const mockFetch = vi.fn();
global.$fetch = mockFetch as unknown as typeof global.$fetch;

describe("portfolio from recorded Alchemy pages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    RECORDED_PAGES.forEach(page => mockFetch.mockResolvedValueOnce(page));
    vi.spyOn(console, "info").mockImplementation(() => {});
  });

  it("drops dust and blocklisted Tokens, keeps the higher duplicate and fills native metadata", async () => {
    expect(await getPortfolio(RECORDED_ADDRESS, createAlchemyBalanceSource("test-key"))).toEqual(
      EXPECTED_PORTFOLIO,
    );
  });

  it("stores a Snapshot with the same total value and Tokens", async () => {
    const snapshot = await createSnapshot(
      RECORDED_ADDRESS,
      createAlchemyBalanceSource("test-key"),
      createInMemoryWalletRepo(),
      createInMemorySnapshotRepo(),
    );
    expect(snapshot.total_value).toBe(6300);
    expect(snapshot.tokens).toEqual([
      { symbol: "ETH", address: null, network: "eth-mainnet", balance: 2, value: 6000 },
      {
        symbol: "OP",
        address: "0x4200000000000000000000000000000000000042",
        network: "opt-mainnet",
        balance: 100,
        value: 250,
      },
      {
        symbol: "USDC",
        address: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
        network: "base-mainnet",
        balance: 50,
        value: 50,
      },
    ]);
  });
});

// Provider-neutral form of the same recorded lines, before deduplication and filtering.
const NEUTRAL_LINES: TokenDto[] = [
  { ...(EXPECTED_TOKENS[0] as TokenDto), percentage: 0 },
  {
    network: "base-mainnet",
    tokenAddress: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
    tokenBalance: 20,
    tokenMetadata: { symbol: "USDC", decimals: 6, name: "USD Coin", logo: null },
    tokenPrice: 1,
    tokenValue: 20,
    percentage: 0,
  },
  { ...(EXPECTED_TOKENS[2] as TokenDto), percentage: 0 },
  {
    network: "arb-mainnet",
    tokenAddress: "0x00000000000000000000000000000000000000d1",
    tokenBalance: 0.1,
    tokenMetadata: { symbol: "DUST", decimals: 18, name: "Dust", logo: null },
    tokenPrice: 1,
    tokenValue: 0.1,
    percentage: 0,
  },
  {
    network: "matic-mainnet",
    tokenAddress: "0x0b91b07beb67333225a5ba0259d55aee10e3a578",
    tokenBalance: 1000,
    tokenMetadata: { symbol: "SPAM", decimals: 18, name: "Spam", logo: null },
    tokenPrice: 5,
    tokenValue: 5000,
    percentage: 0,
  },
  { ...(EXPECTED_TOKENS[1] as TokenDto), percentage: 0 },
];

describe("portfolio from the in-memory balance source", () => {
  beforeEach(() => {
    mockFetch.mockReset();
  });

  it("equals the Alchemy-adapter Portfolio for the equivalent balances, with no key and no $fetch", async () => {
    const source = createInMemoryBalanceSource(NEUTRAL_LINES);
    expect(await getPortfolio(RECORDED_ADDRESS, source)).toEqual(EXPECTED_PORTFOLIO);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("stores an equal Snapshot", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    const snapshot = await createSnapshot(
      RECORDED_ADDRESS,
      createInMemoryBalanceSource(NEUTRAL_LINES),
      createInMemoryWalletRepo(),
      createInMemorySnapshotRepo(),
    );
    expect(snapshot.total_value).toBe(6300);
    expect(snapshot.tokens).toEqual([
      { symbol: "ETH", address: null, network: "eth-mainnet", balance: 2, value: 6000 },
      {
        symbol: "OP",
        address: "0x4200000000000000000000000000000000000042",
        network: "opt-mainnet",
        balance: 100,
        value: 250,
      },
      {
        symbol: "USDC",
        address: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
        network: "base-mainnet",
        balance: 50,
        value: 50,
      },
    ]);
  });

  it("returns an empty Portfolio for an empty source", async () => {
    expect(await getPortfolio(RECORDED_ADDRESS, createInMemoryBalanceSource())).toEqual({
      totalValue: 0,
      totalValueChange24h: null,
      totalValueChangePercent24h: null,
      tokens: [],
    });
  });
});
