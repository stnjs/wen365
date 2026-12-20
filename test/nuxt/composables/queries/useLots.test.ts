import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { defineComponent, h, ref } from "vue";
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import { flushPromises } from "@vue/test-utils";
import { QueryClient, VueQueryPlugin } from "@tanstack/vue-query";
import { useLots } from "~/composables/queries/useLots";
import { DEMO_PORTFOLIO } from "~/utils/demoData";

// Intent: the approved tracker contract, AC-6 and AC-7 — the dashboard reads
// Lots from /api/holdings/:address, tells an ended Session apart from other
// failures, and demo mode shows demo Lots dated relative to today instead.
// $fetch is the process boundary (see usePortfolio.test.ts for why it is
// mocked through mockNuxtImport).
const { mockFetch } = vi.hoisted(() => ({ mockFetch: vi.fn() }));
mockNuxtImport("$fetch", () => mockFetch);

async function setupLots(address: string, demo = false) {
  let api!: ReturnType<typeof useLots>;
  const Harness = defineComponent({
    setup() {
      api = useLots(ref(address), { demo: ref(demo) });
      return () => h("div");
    },
  });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  await mountSuspended(Harness, { global: { plugins: [[VueQueryPlugin, { queryClient }]] } });
  await flushPromises();
  return api;
}

describe("useLots", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("exposes the answer of /api/holdings/:address as data", async () => {
    const lots: LotsDto = { tokens: [] };
    mockFetch.mockResolvedValue(lots);

    const api = await setupLots("0x00000000000000000000000000000000000000aa");

    expect(mockFetch).toHaveBeenCalledWith(
      "/api/holdings/0x00000000000000000000000000000000000000aa",
    );
    expect(api.data.value).toEqual(lots);
  });

  it("flags a 401 answer as an ended Session", async () => {
    mockFetch.mockRejectedValue(Object.assign(new Error("Unauthorized"), { statusCode: 401 }));

    const api = await setupLots("0x00000000000000000000000000000000000000aa");

    expect(api.isUnauthorized.value).toBe(true);
  });

  it("does not flag another failed answer as an ended Session", async () => {
    mockFetch.mockRejectedValue(Object.assign(new Error("Bad Gateway"), { statusCode: 502 }));

    const api = await setupLots("0x00000000000000000000000000000000000000aa");

    expect(api.error.value).not.toBeNull();
    expect(api.isUnauthorized.value).toBe(false);
  });

  it("serves demo Lots for every demo Token without fetching in demo mode", async () => {
    const api = await setupLots("", true);

    expect(mockFetch).not.toHaveBeenCalled();
    expect(api.data.value?.tokens.map(t => t.tokenMetadata.symbol)).toEqual(
      DEMO_PORTFOLIO.tokens.map(t => t.tokenMetadata.symbol),
    );
  });

  it("dates demo Lots relative to today", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-20T12:00:00Z"));

    const api = await setupLots("", true);

    const datesOf = (symbol: string) =>
      api.data.value?.tokens
        .find(t => t.network === "eth-mainnet" && t.tokenMetadata.symbol === symbol)
        ?.lots.map(l => l.acquiredAt);
    // The demo LINK Lot is 362 days old; the demo ETH Lots 540, 300 and 20.
    expect(datesOf("LINK")).toEqual(["2025-12-23T12:00:00.000Z"]);
    expect(datesOf("ETH")).toEqual([
      "2025-06-28T12:00:00.000Z",
      "2026-02-23T12:00:00.000Z",
      "2026-11-30T12:00:00.000Z",
    ]);
  });

  it("gives demo Lots amounts that add up to each demo balance", async () => {
    const api = await setupLots("", true);

    const dated = (api.data.value?.tokens ?? []).filter(t => !t.historyTooLong);
    expect(dated.length).toBeGreaterThan(0);
    for (const tokenLots of dated) {
      const balance = DEMO_PORTFOLIO.tokens.find(
        t => t.network === tokenLots.network && t.tokenAddress === tokenLots.tokenAddress,
      )?.tokenBalance;
      expect(tokenLots.lots.reduce((sum, lot) => sum + lot.amount, 0)).toBeCloseTo(
        balance ?? NaN,
        9,
      );
    }
  });
});
