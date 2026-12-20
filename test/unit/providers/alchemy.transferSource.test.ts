import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createAlchemyTransferSource } from "@server/providers/alchemy";
import { DomainError } from "@server/errors";
import { WALLET, makeAlchemyTransfer, transfersPage } from "../../factories/alchemyTransfers";

// Intent: the approved tracker contract, AC-5 — the Alchemy adapter reads
// arrivals and sends per Network, caps each list at 10 pages, drops repeats,
// and maps upstream failures like the balance adapter (ADR-0004).

const mockFetch = vi.fn();
global.$fetch = mockFetch as unknown as typeof global.$fetch;

const USDC = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
type Params = Record<string, unknown>;
const paramsOf = (call: unknown[] | undefined) =>
  (call?.[1] as { body: { params: Params[] } } | undefined)?.body.params[0] ?? {};

/** Answers by direction so the order of concurrent calls does not matter. */
function answer(byDirection: { in?: unknown[]; out?: unknown[] }) {
  mockFetch.mockImplementation(async (_url: string, options: { body: { params: Params[] } }) => {
    const params = options.body.params[0] ?? {};
    return (params.toAddress ? byDirection.in : byDirection.out)?.shift() ?? transfersPage([]);
  });
}

async function settle<T>(promise: Promise<T>): Promise<T> {
  const outcome = promise.then(
    value => ({ value }),
    error => ({ error }),
  );
  await vi.runAllTimersAsync();
  const result = await outcome;
  if ("error" in result) throw result.error;
  return result.value;
}

describe("alchemy transfer source", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    mockFetch.mockReset();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("asks for arrivals and sends of the Address with the Portfolio's ERC-20s on that Network", async () => {
    answer({});
    const source = createAlchemyTransferSource("key", ["base-mainnet"]);

    await settle(
      source.listTransfers(WALLET, [
        { network: "base-mainnet", tokenAddress: USDC.toUpperCase().replace("0X", "0x") },
        { network: "eth-mainnet", tokenAddress: "0x00000000000000000000000000000000000000c1" },
      ]),
    );

    const calls = mockFetch.mock.calls;
    expect(calls.map(c => c[0])).toEqual([
      "https://base-mainnet.g.alchemy.com/v2/key",
      "https://base-mainnet.g.alchemy.com/v2/key",
    ]);
    const shared = {
      fromBlock: "0x0",
      toBlock: "latest",
      category: ["external", "erc20"],
      contractAddresses: [USDC],
      withMetadata: true,
      excludeZeroValue: true,
      maxCount: "0x3e8",
      order: "asc",
    };
    expect(calls.map(paramsOf)).toEqual([
      { ...shared, toAddress: WALLET },
      { ...shared, fromAddress: WALLET },
    ]);
  });

  it("asks only for native transfers, internal included, on Ethereum when no ERC-20 is held there", async () => {
    answer({});

    await settle(createAlchemyTransferSource("key", ["eth-mainnet"]).listTransfers(WALLET, []));

    const params = paramsOf(mockFetch.mock.calls[0]);
    expect(params.category).toEqual(["external", "internal"]);
    expect(params).not.toHaveProperty("contractAddresses");
  });

  it("maps arrivals and sends to exact raw amounts with lowercase Token Addresses", async () => {
    answer({
      in: [
        transfersPage([
          makeAlchemyTransfer({
            uniqueId: "0x02:log:3",
            hash: "0x02",
            asset: "USDC",
            category: "erc20",
            rawContract: {
              value: "0x2540be401",
              address: USDC.toUpperCase().replace("0X", "0x"),
              decimal: "0x6",
            },
          }),
        ]),
      ],
      out: [
        transfersPage([
          makeAlchemyTransfer({ from: WALLET, to: "0x00000000000000000000000000000000000000cc" }),
        ]),
      ],
    });

    const history = await settle(
      createAlchemyTransferSource("key", ["base-mainnet"]).listTransfers(WALLET, [
        { network: "base-mainnet", tokenAddress: USDC },
      ]),
    );

    expect(history).toEqual({
      truncatedNetworks: [],
      transfers: [
        {
          id: "in:0x02:log:3",
          network: "base-mainnet",
          tokenAddress: USDC,
          symbol: "USDC",
          decimals: 6,
          amount: 10_000_000_001n,
          direction: "in",
          timestamp: "2024-01-01T00:00:00.000Z",
          txHash: "0x02",
        },
        {
          id: "out:0x01:external",
          network: "base-mainnet",
          tokenAddress: null,
          symbol: "ETH",
          decimals: 18,
          amount: 1_000_000_000_000_000_000n,
          direction: "out",
          timestamp: "2024-01-01T00:00:00.000Z",
          txHash: "0x01",
        },
      ],
    });
  });

  it("drops a transfer it receives twice", async () => {
    answer({
      in: [transfersPage([makeAlchemyTransfer()], "p2"), transfersPage([makeAlchemyTransfer()])],
    });

    const history = await settle(
      createAlchemyTransferSource("key", ["base-mainnet"]).listTransfers(WALLET, []),
    );

    expect(history.transfers).toHaveLength(1);
  });

  it("leaves out a transfer from the Address to itself", async () => {
    answer({ in: [transfersPage([makeAlchemyTransfer({ from: WALLET })])] });

    const history = await settle(
      createAlchemyTransferSource("key", ["base-mainnet"]).listTransfers(WALLET, []),
    );

    expect(history.transfers).toEqual([]);
  });

  it("marks a Network too long when a list needs more than 10 pages and keeps the other Networks", async () => {
    mockFetch.mockImplementation(async (url: string, options: { body: { params: Params[] } }) => {
      if (url.startsWith("https://base-mainnet"))
        return transfersPage([makeAlchemyTransfer()], "more");
      return transfersPage(options.body.params[0]?.toAddress ? [makeAlchemyTransfer()] : []);
    });

    const history = await settle(
      createAlchemyTransferSource("key", ["base-mainnet", "arb-mainnet"]).listTransfers(WALLET, []),
    );

    expect(history.truncatedNetworks).toEqual(["base-mainnet"]);
    expect(history.transfers.map(t => t.network)).toEqual(["arb-mainnet"]);
    const baseCalls = mockFetch.mock.calls.filter(c =>
      String(c[0]).startsWith("https://base-mainnet"),
    );
    expect(baseCalls).toHaveLength(20);
  });

  it("reads a list of exactly 10 pages in full", async () => {
    let page = 0;
    mockFetch.mockImplementation(async (_url: string, options: { body: { params: Params[] } }) => {
      if (!options.body.params[0]?.toAddress) return transfersPage([]);
      page += 1;
      return transfersPage(
        [makeAlchemyTransfer({ uniqueId: `u${page}` })],
        page < 10 ? "more" : undefined,
      );
    });

    const history = await settle(
      createAlchemyTransferSource("key", ["base-mainnet"]).listTransfers(WALLET, []),
    );

    expect(history.truncatedNetworks).toEqual([]);
    expect(history.transfers).toHaveLength(10);
  });

  it("retries a transient failure and then succeeds", async () => {
    mockFetch.mockRejectedValueOnce(new Error("socket hang up"));
    mockFetch.mockResolvedValue(transfersPage([makeAlchemyTransfer()]));

    const history = await settle(
      createAlchemyTransferSource("key", ["base-mainnet"]).listTransfers(WALLET, []),
    );

    expect(history.transfers.length).toBeGreaterThan(0);
  });

  it("maps HTTP 429 to a rateLimited error", async () => {
    mockFetch.mockRejectedValue(Object.assign(new Error("slow down"), { statusCode: 429 }));

    const err = await settle(
      createAlchemyTransferSource("key", ["base-mainnet"]).listTransfers(WALLET, []),
    ).catch(e => e);

    expect(DomainError.is(err) && err.kind).toBe("rateLimited");
  });

  it.each([
    ["a malformed page", { result: { transfers: "nope" } }],
    ["a JSON-RPC error", { jsonrpc: "2.0", id: 1, error: { code: -32602, message: "bad params" } }],
    [
      "an amount that is not hex",
      transfersPage([
        makeAlchemyTransfer({ rawContract: { value: "zz", address: null, decimal: "0x12" } }),
      ]),
    ],
  ])("fails the whole read as upstreamFailed on %s", async (_label, body) => {
    mockFetch.mockResolvedValue(body);

    const err = await settle(
      createAlchemyTransferSource("key", ["base-mainnet"]).listTransfers(WALLET, []),
    ).catch(e => e);

    expect(DomainError.is(err) && err.kind).toBe("upstreamFailed");
    expect(DomainError.is(err) && err.message).toBe("alchemy request failed");
  });
});
