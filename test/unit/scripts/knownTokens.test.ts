import { describe, it, expect } from "vitest";
import { NETWORKS } from "#shared/config/networks";
import { knownTokenRows } from "~~/scripts/known-tokens.mjs";

// Intent: the review decision that a script writes the known-Token list from
// CoinGecko's top coins by market value, with each coin's contract on every
// supported Network, instead of anyone typing addresses.

// Trimmed from CoinGecko's /coins/markets and /coins/list?include_platform=true answers.
const TOP_COINS = [
  { id: "tether", symbol: "usdt" },
  { id: "usd-coin", symbol: "usdc" },
];
const COINS: { id: string; platforms: Record<string, string> }[] = [
  {
    id: "1inch",
    platforms: {
      ethereum: "0x111111111117dc0aa78b770fa6a738034120c302",
      "arbitrum-one": "0x6314c31a7a1652ce482cffe247e9cb7c3f4bb9af",
      base: "0xc5fecc3a29fb57b5024eec8a2239d4621e111cbe",
    },
  },
  {
    id: "tether",
    platforms: {
      ethereum: "0xdac17f958d2ee523a2206206994597c13d831ec7",
      tron: "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t",
      avalanche: "0x9702230a8ea53601f5cd2dc00fdbc13d4df4a8c7",
    },
  },
  {
    id: "usd-coin",
    platforms: {
      ethereum: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
      solana: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
      avalanche: "0xb97ef9ef8734c71904d8002f8b6bc66dd9c48a6e",
      "optimistic-ethereum": "0x0b2c639c533813f4aa9d7837caf62653d097ff85",
      "arbitrum-one": "0xaf88d065e77c8cc2239327c5edb3a432268e5831",
      "polygon-pos": "0x3c499c542cef5e3811e1192ce70d8cc03d5c3359",
      base: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
    },
  },
];

describe("knownTokenRows", () => {
  it("lists a top coin's contract on each supported Network", () => {
    expect(knownTokenRows(TOP_COINS, COINS, NETWORKS)).toContainEqual({
      coingeckoId: "usd-coin",
      symbol: "USDC",
      contracts: {
        "eth-mainnet": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
        "base-mainnet": "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
        "arb-mainnet": "0xaf88d065e77c8cc2239327c5edb3a432268e5831",
        "opt-mainnet": "0x0b2c639c533813f4aa9d7837caf62653d097ff85",
        "matic-mainnet": "0x3c499c542cef5e3811e1192ce70d8cc03d5c3359",
      },
    });
  });

  it("leaves out a top coin with a contract on only one supported Network", () => {
    const ids = knownTokenRows(TOP_COINS, COINS, NETWORKS).map(row => row.coingeckoId);

    expect(ids).not.toContain("tether");
  });

  it("leaves out a coin outside the top coins", () => {
    const ids = knownTokenRows(TOP_COINS, COINS, NETWORKS).map(row => row.coingeckoId);

    expect(ids).not.toContain("1inch");
  });
});
