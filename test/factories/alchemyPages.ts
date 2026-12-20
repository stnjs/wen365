/**
 * Recorded-shape Alchemy tokens-by-address pages for a synthetic Address.
 * Two pages: the second repeats the Base USDC line at a lower value (dedupe
 * keeps the higher), and the set holds a below-floor dust Token, a
 * blocklisted Polygon Token and a native Token with no metadata.
 */
const ADDRESS = "0x00000000000000000000000000000000000000a1";
const PRICE_AT = "2025-01-01T00:00:00Z";

const usd = (value: string) => [{ currency: "usd", value, lastUpdatedAt: PRICE_AT }];

export const RECORDED_PAGES = [
  {
    data: {
      tokens: [
        {
          address: ADDRESS,
          network: "eth-mainnet",
          tokenAddress: null,
          tokenBalance: "0x1bc16d674ec80000", // 2 ETH
          tokenMetadata: { symbol: null, decimals: null, name: null, logo: null },
          tokenPrices: usd("3000"),
        },
        {
          address: ADDRESS,
          network: "base-mainnet",
          tokenAddress: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
          tokenBalance: "0x2faf080", // 50 USDC
          tokenMetadata: { symbol: "USDC", decimals: 6, name: "USD Coin", logo: null },
          tokenPrices: usd("1"),
        },
        {
          address: ADDRESS,
          network: "arb-mainnet",
          tokenAddress: "0x00000000000000000000000000000000000000d1",
          tokenBalance: "0x16345785d8a0000", // 0.1 DUST
          tokenMetadata: { symbol: "DUST", decimals: 18, name: "Dust", logo: null },
          tokenPrices: usd("1"),
        },
      ],
      pageKey: "page-2",
    },
  },
  {
    data: {
      tokens: [
        {
          address: ADDRESS,
          network: "base-mainnet",
          tokenAddress: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
          tokenBalance: "0x1312d00", // 20 USDC (duplicate line, lower value)
          tokenMetadata: { symbol: "USDC", decimals: 6, name: "USD Coin", logo: null },
          tokenPrices: usd("1"),
        },
        {
          address: ADDRESS,
          network: "matic-mainnet",
          tokenAddress: "0x0b91b07beb67333225a5ba0259d55aee10e3a578",
          tokenBalance: "0x3635c9adc5dea00000", // 1000 of a blocklisted Token
          tokenMetadata: { symbol: "SPAM", decimals: 18, name: "Spam", logo: null },
          tokenPrices: usd("5"),
        },
        {
          address: ADDRESS,
          network: "opt-mainnet",
          tokenAddress: "0x4200000000000000000000000000000000000042",
          tokenBalance: "0x56bc75e2d63100000", // 100 OP
          tokenMetadata: { symbol: "OP", decimals: 18, name: "Optimism", logo: null },
          tokenPrices: usd("2.5"),
        },
      ],
      pageKey: null,
    },
  },
];

export const RECORDED_ADDRESS = ADDRESS;
