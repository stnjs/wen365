import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createAlchemyBalanceSource } from "@server/providers/alchemy";
import { SUPPORTED_NETWORKS } from "@server/config/networks";
import { NETWORK_BY_ID } from "#shared/config/networks";
import { DomainError } from "@server/errors";
import { RECORDED_ADDRESS, RECORDED_PAGES } from "../../factories/alchemyPages";
import { makeAlchemyToken } from "../../factories/alchemy";

const mockFetch = vi.fn();
global.$fetch = mockFetch as unknown as typeof global.$fetch;

const page = (tokens: unknown[], pageKey: string | null = null) => ({ data: { tokens, pageKey } });

// Drives the source with fake timers so the retry backoff costs no wall time.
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

describe("alchemy balance source", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("requests only the Networks it is given, under the Alchemy slugs", async () => {
    mockFetch.mockResolvedValueOnce(page([]));
    const source = createAlchemyBalanceSource("key", ["base-mainnet", "arb-mainnet"]);
    await settle(source.listTokens(RECORDED_ADDRESS));
    const [url, options] = mockFetch.mock.calls[0] as [string, { body: { addresses: unknown } }];
    expect(url).toBe("https://api.g.alchemy.com/data/v1/key/assets/tokens/by-address");
    expect(options.body.addresses).toEqual([
      { address: RECORDED_ADDRESS, networks: ["base-mainnet", "arb-mainnet"] },
    ]);
  });

  it("queries the configured Networks when none are given", async () => {
    mockFetch.mockResolvedValueOnce(page([]));
    await settle(createAlchemyBalanceSource("key").listTokens(RECORDED_ADDRESS));
    const [, options] = mockFetch.mock.calls[0] as [
      string,
      { body: { addresses: { networks: string[] }[] } },
    ];
    expect(options.body.addresses[0]?.networks).toEqual(
      SUPPORTED_NETWORKS.map(id => NETWORK_BY_ID[id].providerSlugs.alchemy),
    );
  });

  it("follows pageKey and returns the Tokens of every page", async () => {
    RECORDED_PAGES.forEach(p => mockFetch.mockResolvedValueOnce(p));
    const tokens = await settle(createAlchemyBalanceSource("key").listTokens(RECORDED_ADDRESS));
    expect(tokens).toHaveLength(6);
    expect(
      (mockFetch.mock.calls[1] as [string, { body: { pageKey: string } }])[1].body.pageKey,
    ).toBe("page-2");
  });

  it("retries a transient failure and then succeeds", async () => {
    mockFetch.mockRejectedValueOnce(new Error("socket hang up"));
    mockFetch.mockResolvedValueOnce(page([makeAlchemyToken()]));
    const tokens = await settle(createAlchemyBalanceSource("key").listTokens(RECORDED_ADDRESS));
    expect(tokens).toHaveLength(1);
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it("maps HTTP 429 to a rateLimited error", async () => {
    mockFetch.mockRejectedValue(Object.assign(new Error("slow down"), { statusCode: 429 }));
    const err = await settle(createAlchemyBalanceSource("key").listTokens(RECORDED_ADDRESS)).catch(
      e => e,
    );
    expect(DomainError.is(err) && err.kind).toBe("rateLimited");
  });

  it("fails the whole read as upstreamFailed when a page is malformed", async () => {
    mockFetch.mockResolvedValueOnce({ data: { tokens: "nope" } });
    const err = await settle(createAlchemyBalanceSource("key").listTokens(RECORDED_ADDRESS)).catch(
      e => e,
    );
    expect(DomainError.is(err) && err.kind).toBe("upstreamFailed");
  });

  it("fails the whole read as upstreamFailed when a Token has a balance that is not hex", async () => {
    mockFetch.mockResolvedValueOnce(page([makeAlchemyToken({ tokenBalance: "not-hex" })]));
    const err = await settle(createAlchemyBalanceSource("key").listTokens(RECORDED_ADDRESS)).catch(
      e => e,
    );
    expect(DomainError.is(err) && err.kind).toBe("upstreamFailed");
    expect(DomainError.is(err) && err.details).toEqual({ reason: "token_contract_violation" });
  });

  it("stops after 100 pages with upstreamFailed", async () => {
    mockFetch.mockResolvedValue(page([], "again"));
    const err = await settle(createAlchemyBalanceSource("key").listTokens(RECORDED_ADDRESS)).catch(
      e => e,
    );
    expect(DomainError.is(err) && err.details).toEqual({
      reason: "max_pages_reached",
      maxPages: 100,
    });
    expect(mockFetch).toHaveBeenCalledTimes(100);
  });
});
