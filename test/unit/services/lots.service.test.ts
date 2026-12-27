import { afterEach, describe, it, expect, vi } from "vitest";
import { getLots } from "@server/services/lots.service";
import {
  createInMemoryBalanceSource,
  createInMemoryTransferSource,
  type BalanceSource,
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
    transactionHash: `0x${seq.toString(16).padStart(64, "0")}`,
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
      tokenBalance: 0.75,
      tokenValue: 1500,
      historyTooLong: false,
    });
    expect(lots.tokens[0]?.lots).toMatchObject([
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

    expect(lots.tokens[0]?.lots?.at(-1)).toEqual({
      acquiredAt: null,
      amount: 0.25,
      value: 500,
      origin: "unknown",
    });
  });

  // Intent: the lot-explorer-links contract, AC-1 — the answer names each dated
  // Lot's arrival, so the dashboard can link to it, and none for units with no
  // date. Half an ETH bought on Ethereum is carried to Base, which holds 0.75.
  async function lotsOfBaseEth() {
    const balances = createInMemoryBalanceSource([token({ network: "base-mainnet" })]);
    const bought = transfer({
      direction: "in",
      amount: ETH / 2n,
      timestamp: "2024-01-01T00:00:00Z",
    });
    const transfers = createInMemoryTransferSource([
      bought,
      transfer({ direction: "out", amount: ETH / 2n, timestamp: "2024-06-01T12:00:00Z" }),
      transfer({
        direction: "in",
        amount: ETH / 2n,
        timestamp: "2024-06-01T12:10:00Z",
        network: "base-mainnet",
      }),
    ]);
    const lots = await getLots(WALLET, balances, transfers);
    return { bought, lots: lots.tokens[0]?.lots ?? [] };
  }

  it("names a carried Lot's arrival on the Network it was bought on", async () => {
    const { bought, lots } = await lotsOfBaseEth();

    expect(lots[0]).toMatchObject({
      origin: "bridge",
      arrival: { network: "eth-mainnet", transactionHash: bought.transactionHash },
    });
  });

  it("names no arrival for units with no date", async () => {
    const { lots } = await lotsOfBaseEth();

    expect(lots[1]).toMatchObject({ acquiredAt: null, amount: 0.25 });
    expect(lots[1]).not.toHaveProperty("arrival");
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
    expect(base).toMatchObject({ historyTooLong: true });
    expect(base).not.toHaveProperty("lots");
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

  // Bug: gas paid in ETH is not in the history, so a bridge carried the dates
  // of the oldest units although gas had already spent some of them, and the
  // carried date came out earlier than the true one (ADR-0007: dates err late).
  it.each([
    [
      "part of the balance",
      ETH,
      [token({ tokenBalance: 0.984375, tokenValue: 1968.75 })],
      0.015625,
    ],
    ["the whole balance", ETH + (ETH * 63n) / 64n, [], 1],
  ])(
    "carries the dates gas left behind when a bridge moves %s",
    async (_label, bridged, ethereumHeld, fromMarch) => {
      // 1 ETH bought in January and 1 in March; 1/64 ETH of gas paid since.
      const balances = createInMemoryBalanceSource([
        ...ethereumHeld,
        token({ network: "base-mainnet", tokenBalance: Number(bridged) / 1e18, tokenValue: 100 }),
      ]);
      const transfers = createInMemoryTransferSource([
        transfer({ direction: "in", amount: ETH, timestamp: "2024-01-01T00:00:00Z" }),
        transfer({ direction: "in", amount: ETH, timestamp: "2024-03-01T00:00:00Z" }),
        transfer({ direction: "out", amount: bridged, timestamp: "2024-06-01T12:00:00Z" }),
        transfer({
          direction: "in",
          amount: bridged,
          timestamp: "2024-06-01T12:10:00Z",
          network: "base-mainnet",
        }),
      ]);

      const lots = await getLots(WALLET, balances, transfers);

      const base = lots.tokens.find(t => t.network === "base-mainnet");
      expect(base?.lots?.map(lot => [lot.acquiredAt, lot.amount, lot.origin])).toEqual([
        ["2024-01-01T00:00:00Z", 0.984375, "bridge"],
        ["2024-03-01T00:00:00Z", fromMarch, "bridge"],
      ]);
    },
  );

  // Bug: a bridge onward in the second a carry landed on Base, which already
  // held March ETH, took the carry's January date, although it may have left
  // before the carry arrived. 1/64 ETH of gas on Base is set aside first.
  it("dates on arrival what a same-second onward bridge takes from a carry", async () => {
    const at = "2024-09-01T12:00:00Z";
    const balances = createInMemoryBalanceSource([
      token({ network: "base-mainnet", tokenBalance: 1.484375, tokenValue: 2968.75 }),
      token({ network: "opt-mainnet", tokenBalance: 1, tokenValue: 2000 }),
    ]);
    const transfers = createInMemoryTransferSource([
      transfer({ direction: "in", amount: 2n * ETH, timestamp: "2024-01-01T00:00:00Z" }),
      transfer({
        direction: "in",
        amount: ETH,
        timestamp: "2024-03-01T00:00:00Z",
        network: "base-mainnet",
      }),
      transfer({ direction: "out", amount: 2n * ETH, timestamp: "2024-09-01T11:59:00Z" }),
      transfer({ direction: "in", amount: 2n * ETH, timestamp: at, network: "base-mainnet" }),
      transfer({ direction: "out", amount: ETH / 2n, timestamp: at, network: "base-mainnet" }),
      transfer({ direction: "out", amount: ETH, timestamp: at, network: "base-mainnet" }),
      transfer({
        direction: "in",
        amount: ETH,
        timestamp: "2024-09-01T12:05:00Z",
        network: "opt-mainnet",
      }),
    ]);

    const lots = await getLots(WALLET, balances, transfers);

    const optimism = lots.tokens.find(t => t.network === "opt-mainnet");
    expect(optimism?.lots).toMatchObject([
      { acquiredAt: "2024-09-01T12:05:00Z", amount: 1, value: 2000, origin: "transfer" },
    ]);
  });

  describe("when a transfer lands while the balance and history are read", () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    // The balance as each read finds it, in order; later reads repeat the last.
    const balanceReads = (...reads: TokenDto[][]) => {
      let calls = 0;
      const source: BalanceSource = {
        listTokens: address => {
          const tokens = reads[Math.min(calls++, reads.length - 1)] ?? [];
          return createInMemoryBalanceSource(tokens).listTokens(address);
        },
      };
      return { source, calls: () => calls };
    };

    const onBase = token({ network: "base-mainnet", tokenBalance: 1, tokenValue: 2000 });
    const ethereumHolding = (eth: number) => [
      token({ tokenBalance: eth, tokenValue: eth * 2000 }),
      onBase,
    ];
    // 1 ETH bought in January and 1 in March, 1/64 ETH of gas paid, 1 ETH
    // bridged to Base, then one more transfer close to the first balance read.
    const history = (late: Transfer) =>
      createInMemoryTransferSource([
        transfer({ direction: "in", amount: ETH, timestamp: "2024-01-01T00:00:00Z" }),
        transfer({ direction: "in", amount: ETH, timestamp: "2024-03-01T00:00:00Z" }),
        transfer({ direction: "out", amount: ETH, timestamp: "2024-06-01T12:00:00Z" }),
        transfer({
          direction: "in",
          amount: ETH,
          timestamp: "2024-06-01T12:10:00Z",
          network: "base-mainnet",
        }),
        late,
      ]);
    const sendAfterFirstRead = transfer({
      direction: "out",
      amount: ETH / 64n,
      timestamp: "2024-06-02T00:00:01Z",
    });

    // Bug (review): a send in the history but not yet in the balance hid the
    // gas from the set-aside, so the bridge carried a date earlier than the
    // true one (ADR-0007: dates err late). Reading again fixed the bridge, but
    // squaring with the stale read then kept the set-aside January unit on
    // Ethereum. A second read that is higher, from an arrival the history has
    // not seen, must not hide the gas either.
    it.each([
      [
        "a send lands after the first balance read",
        sendAfterFirstRead,
        [ethereumHolding(0.984375), ethereumHolding(0.96875)],
        [["2024-03-01T00:00:00Z", 0.96875, "transfer"]],
        [0.96875, 1937.5],
      ],
      [
        "an arrival lands after the history read",
        transfer({ direction: "in", amount: ETH / 64n, timestamp: "2024-06-01T23:30:00Z" }),
        [ethereumHolding(1), ethereumHolding(1.03125)],
        [
          ["2024-03-01T00:00:00Z", 0.984375, "transfer"],
          ["2024-06-01T23:30:00Z", 0.015625, "transfer"],
        ],
        [1, 2000],
      ],
    ])(
      "keeps the dates gas left behind when %s",
      async (_label, late, reads, onEthereum, shown) => {
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(new Date("2024-06-02T00:00:00Z"));
        const { source } = balanceReads(...reads);

        const lots = await getLots(WALLET, source, history(late));

        const lotsOn = (network: NetworkId) =>
          lots.tokens
            .find(t => t.network === network)
            ?.lots?.map(lot => [lot.acquiredAt, lot.amount, lot.origin]);
        expect(lotsOn("base-mainnet")).toEqual([
          ["2024-01-01T00:00:00Z", 0.984375, "bridge"],
          ["2024-03-01T00:00:00Z", 0.015625, "bridge"],
        ]);
        expect(lotsOn("eth-mainnet")).toEqual(onEthereum);
        // The balance shown is the lower read the Lots were squared against, so it never contradicts them.
        const ethereum = lots.tokens.find(t => t.network === "eth-mainnet");
        expect([ethereum?.tokenBalance, ethereum?.tokenValue]).toEqual(shown);
      },
    );

    it("gives a lowered balance's value unrounded, as the Portfolio does", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2024-06-02T00:00:00Z"));
      const priced = (eth: number) => [
        token({ tokenBalance: eth, tokenPrice: 1.234, tokenValue: eth * 1.234 }),
        onBase,
      ];
      const { source } = balanceReads(priced(0.984375), priced(0.96875));

      const lots = await getLots(WALLET, source, history(sendAfterFirstRead));

      const ethereum = lots.tokens.find(t => t.network === "eth-mainnet");
      // Rounded to cents this would be 1.2.
      expect(ethereum?.tokenValue).toBe(0.96875 * 1.234);
    });

    it("reads the balance only once when the newest transfer is hours old", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2024-06-02T02:00:01Z"));
      const { source, calls } = balanceReads(ethereumHolding(0.96875));

      await getLots(WALLET, source, history(sendAfterFirstRead));

      expect(calls()).toBe(1);
    });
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

// Intent: the review decision that a bridge moving a Token's whole balance
// keeps its purchase dates for Tokens on the known-Token list, and that a
// look-alike copying a listed symbol never reads the listed contracts.
describe("getLots with the known-Token list", () => {
  // USDC's contracts on Ethereum and Arbitrum, as the known-Token list holds them.
  const USDC_ETHEREUM = "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48";
  const USDC_ARBITRUM = "0xaf88d065e77c8cc2239327c5edb3a432268e5831";
  const LOOKALIKE = "0x00000000000000000000000000000000000000ee";
  const USDC = 10n ** 6n;

  const usdcOn = (network: NetworkId, tokenAddress: string): TokenDto =>
    token({
      network,
      tokenAddress,
      tokenBalance: 999.5,
      tokenMetadata: { symbol: "USDC", decimals: 6, name: "USD Coin", logo: null },
      tokenPrice: 1,
      tokenValue: 999.5,
    });

  // 1,000 USDC bought on Ethereum, then all of it bridged to Arbitrum.
  const wholeBalanceBridge = (arrivalAddress: string): Transfer[] => [
    transfer({
      direction: "in",
      amount: 1000n * USDC,
      timestamp: "2025-10-03T09:00:00Z",
      tokenAddress: USDC_ETHEREUM,
      symbol: "USDC",
      decimals: 6,
    }),
    transfer({
      direction: "out",
      amount: 1000n * USDC,
      timestamp: "2026-12-01T10:00:00Z",
      tokenAddress: USDC_ETHEREUM,
      symbol: "USDC",
      decimals: 6,
    }),
    transfer({
      direction: "in",
      amount: (9995n * USDC) / 10n,
      timestamp: "2026-12-01T10:05:00Z",
      network: "arb-mainnet",
      tokenAddress: arrivalAddress,
      symbol: "USDC",
      decimals: 6,
    }),
  ];

  it("keeps the purchase date of a listed Token bridged whole off a Network", async () => {
    const balances = createInMemoryBalanceSource([usdcOn("arb-mainnet", USDC_ARBITRUM)]);
    const transfers = createInMemoryTransferSource(wholeBalanceBridge(USDC_ARBITRUM));

    const lots = await getLots(WALLET, balances, transfers);

    expect(lots.tokens[0]?.lots).toMatchObject([
      { acquiredAt: "2025-10-03T09:00:00Z", amount: 999.5, value: 999.5, origin: "bridge" },
    ]);
  });

  it("dates a look-alike of a listed symbol on arrival", async () => {
    const balances = createInMemoryBalanceSource([usdcOn("arb-mainnet", LOOKALIKE)]);
    const transfers = createInMemoryTransferSource(wholeBalanceBridge(LOOKALIKE));

    const lots = await getLots(WALLET, balances, transfers);

    expect(lots.tokens[0]?.lots).toMatchObject([
      { acquiredAt: "2026-12-01T10:05:00Z", amount: 999.5, value: 999.5, origin: "transfer" },
    ]);
  });
});
