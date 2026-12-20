import { describe, it, expect, vi, beforeEach } from "vitest";
import { defineComponent, h, ref } from "vue";
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import { flushPromises } from "@vue/test-utils";
import { QueryClient, VueQueryPlugin } from "@tanstack/vue-query";
import { useHoldings } from "~/composables/queries/useHoldings";
import { DEMO_PORTFOLIO } from "~/utils/demoData";

// Intent: the approved tracker contract, AC-6 and AC-7 — the dashboard reads
// Lots from /api/holdings/:address, and demo mode shows demo Lots instead.
// $fetch is the process boundary (see usePortfolio.test.ts for why it is
// mocked through mockNuxtImport).
const { mockFetch } = vi.hoisted(() => ({ mockFetch: vi.fn() }));
mockNuxtImport("$fetch", () => mockFetch);

async function setupHoldings(address: string, demo = false) {
  let api!: ReturnType<typeof useHoldings>;
  const Harness = defineComponent({
    setup() {
      api = useHoldings(ref(address), { demo: ref(demo) });
      return () => h("div");
    },
  });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  await mountSuspended(Harness, { global: { plugins: [[VueQueryPlugin, { queryClient }]] } });
  await flushPromises();
  return api;
}

describe("useHoldings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches /api/holdings/:address and exposes the response as data", async () => {
    const holdings: HoldingsDto = { tokens: [] };
    mockFetch.mockResolvedValue(holdings);

    const api = await setupHoldings("0x00000000000000000000000000000000000000aa");

    expect(mockFetch).toHaveBeenCalledWith(
      "/api/holdings/0x00000000000000000000000000000000000000aa",
    );
    expect(api.data.value).toEqual(holdings);
  });

  it("serves demo Lots for every demo Token without fetching in demo mode", async () => {
    const api = await setupHoldings("", true);

    expect(mockFetch).not.toHaveBeenCalled();
    expect(api.data.value?.tokens.map(t => t.tokenMetadata.symbol)).toEqual(
      DEMO_PORTFOLIO.tokens.map(t => t.tokenMetadata.symbol),
    );
  });

  it("dates demo Lots so their amounts add up to each demo balance", async () => {
    const api = await setupHoldings("", true);

    const dated = (api.data.value?.tokens ?? []).filter(t => !t.historyTooLong);
    expect(dated.length).toBeGreaterThan(0);
    for (const holding of dated) {
      const balance = DEMO_PORTFOLIO.tokens.find(
        t => t.network === holding.network && t.tokenAddress === holding.tokenAddress,
      )?.tokenBalance;
      expect(holding.lots.reduce((sum, lot) => sum + lot.amount, 0)).toBeCloseTo(balance ?? NaN, 9);
    }
  });
});
