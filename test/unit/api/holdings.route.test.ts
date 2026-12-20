import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { makeAlchemyToken } from "../../factories/alchemy";
import { WALLET, makeAlchemyTransfer, transfersPage } from "../../factories/alchemyTransfers";

// Intent: the approved tracker contract, AC-6 — GET /api/holdings/:address is
// bound to the Session and answers per Token of the live Portfolio.
//
// The unit project has no Nitro, so its auto-imports are stubbed where they
// stand for outside boundaries: the sealed Session cookie
// (requireUserSession), runtime config, routing and h3's error shape.
// Alchemy is mocked at $fetch, as test/AGENTS.md prescribes for routes.

interface HttpError extends Error {
  statusCode: number;
}

const createErrorStub = (opts: { statusCode: number; statusMessage?: string }) =>
  Object.assign(new Error(opts.statusMessage ?? "error"), { statusCode: opts.statusCode });

vi.stubGlobal("createError", createErrorStub);
vi.stubGlobal("defineEventHandler", (handler: unknown) => handler);
vi.stubGlobal("getRouterParams", (event: { context: { params: unknown } }) => event.context.params);
vi.stubGlobal("useRuntimeConfig", () => ({ alchemyApiKey: "key", dataProvider: "alchemy" }));
vi.stubGlobal("requireUserSession", async (event: { context: { session?: unknown } }) => {
  if (!event.context.session)
    throw createErrorStub({ statusCode: 401, statusMessage: "Unauthorized" });
  return event.context.session;
});
const mockFetch = vi.fn();
vi.stubGlobal("$fetch", mockFetch);

const { default: handler } =
  (await import("../../../server/api/holdings/[walletAddress].get")) as unknown as {
    default: (event: unknown) => Promise<HoldingsDto>;
  };

const PORTFOLIO_URL = "https://api.g.alchemy.com/data/v1/key/assets/tokens/by-address";
const ETH_PRICE = [{ currency: "usd", value: "2000", lastUpdatedAt: "2026-12-20T00:00:00Z" }];

function request(address: string, sessionAddress: string | null) {
  return handler({
    path: `/api/holdings/${address}`,
    context: {
      params: { walletAddress: address },
      session: sessionAddress ? { user: { address: sessionAddress } } : undefined,
    },
  });
}

/** Alchemy: 1 ETH on Ethereum, 1 ETH on Base, and a $0.10 dust Token. */
function alchemyAnswers(transferAnswer: (url: string, params: Record<string, unknown>) => unknown) {
  mockFetch.mockImplementation(
    async (url: string, options: { body: { params?: Record<string, unknown>[] } }) => {
      if (url === PORTFOLIO_URL) {
        return {
          data: {
            pageKey: null,
            tokens: [
              makeAlchemyToken({ address: WALLET, tokenPrices: ETH_PRICE }),
              makeAlchemyToken({
                address: WALLET,
                network: "base-mainnet",
                tokenPrices: ETH_PRICE,
              }),
              makeAlchemyToken({
                address: WALLET,
                tokenAddress: "0x00000000000000000000000000000000000000dd",
                tokenMetadata: { symbol: "DUST", decimals: 18, name: "Dust", logo: null },
                tokenPrices: [
                  { currency: "usd", value: "0.1", lastUpdatedAt: "2026-12-20T00:00:00Z" },
                ],
              }),
            ],
          },
        };
      }
      return transferAnswer(url, options.body.params?.[0] ?? {});
    },
  );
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

describe("GET /api/holdings/:address", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockFetch.mockReset();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("answers 401 without a Session", async () => {
    const err = (await request(WALLET, null).catch(e => e)) as HttpError;

    expect(err.statusCode).toBe(401);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("answers 403 when the Session's Address differs from the path", async () => {
    const err = (await request(WALLET, "0x00000000000000000000000000000000000000bb").catch(
      e => e,
    )) as HttpError;

    expect(err.statusCode).toBe(403);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("answers 400 for a malformed Address", async () => {
    const err = (await request("0x123", "0x123").catch(e => e)) as HttpError;

    expect(err.statusCode).toBe(400);
  });

  it("answers Lots per Portfolio Token, leaving out dust", async () => {
    alchemyAnswers((url, params) =>
      url.startsWith("https://eth-mainnet") && params.toAddress
        ? transfersPage([
            makeAlchemyTransfer({ metadata: { blockTimestamp: "2024-01-01T00:00:00.000Z" } }),
          ])
        : transfersPage([]),
    );

    const holdings = await settle(request(WALLET, WALLET.toUpperCase().replace("0X", "0x")));

    expect(
      holdings.tokens.map(t => [
        t.network,
        t.historyTooLong,
        t.lots.map(l => [l.acquiredAt, l.amount, l.origin]),
      ]),
    ).toEqual([
      ["eth-mainnet", false, [["2024-01-01T00:00:00.000Z", 1, "transfer"]]],
      ["base-mainnet", false, [[null, 1, "unknown"]]],
    ]);
  });

  it("marks a Token history too long when its Network needs more than 10 pages", async () => {
    alchemyAnswers(url =>
      url.startsWith("https://base-mainnet")
        ? transfersPage([makeAlchemyTransfer()], "more")
        : transfersPage([]),
    );

    const holdings = await settle(request(WALLET, WALLET));

    expect(holdings.tokens.find(t => t.network === "base-mainnet")).toMatchObject({
      historyTooLong: true,
      lots: [],
    });
  });

  it("fails the whole request with 502 when one Network's transfers cannot be read", async () => {
    alchemyAnswers(url =>
      url.startsWith("https://arb-mainnet")
        ? { result: { transfers: "broken" } }
        : transfersPage([]),
    );

    const err = (await settle(request(WALLET, WALLET)).catch(e => e)) as HttpError;

    expect(err.statusCode).toBe(502);
  });
});
