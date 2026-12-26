import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { defineComponent, h, ref } from "vue";
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import { flushPromises } from "@vue/test-utils";
import { QueryClient, VueQueryPlugin } from "@tanstack/vue-query";
import { usePortfolio } from "~/composables/queries/usePortfolio";
import { DEMO_PORTFOLIO } from "~/utils/demoData";

// $fetch is the real HTTP client Nuxt ships (ofetch) with the network under it
// stood in, so a retry inside the client counts as a read (test/AGENTS.md).
const { network, client } = await vi.hoisted(async () => {
  const { createFetch } = await import("ofetch");
  const network = vi.fn<typeof fetch>();
  return { network, client: createFetch({ fetch: network }) };
});
mockNuxtImport("$fetch", () => client);

const ADDRESS = "0x0000000000000000000000000000000000000001";
const PORTFOLIO_URL = `/api/portfolio/${ADDRESS}`;

function answer(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

type Address = Parameters<typeof usePortfolio>[0];
type DemoOpt = NonNullable<Parameters<typeof usePortfolio>[1]>["demo"];

async function setupPortfolio(opts: { address: Address; demo?: DemoOpt; client?: QueryClient }) {
  let api!: ReturnType<typeof usePortfolio>;

  const Harness = defineComponent({
    setup() {
      api = usePortfolio(opts.address, opts.demo !== undefined ? { demo: opts.demo } : {});
      return () => h("div");
    },
  });

  // Fresh, retry-disabled client per test so error cases don't trigger
  // exponential backoff and so cached results don't leak between tests.
  const queryClient =
    opts.client ?? new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });

  await mountSuspended(Harness, {
    global: { plugins: [[VueQueryPlugin, { queryClient }]] },
  });

  return { api: () => api };
}

describe("usePortfolio", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("does not fetch when address is null", async () => {
    const { api } = await setupPortfolio({ address: ref<string | null>(null) });
    await flushPromises();

    expect(network).not.toHaveBeenCalled();
    expect(api().data.value).toBeUndefined();
  });

  it("does not fetch when address is an empty string", async () => {
    const { api } = await setupPortfolio({ address: ref("") });
    await flushPromises();

    expect(network).not.toHaveBeenCalled();
    expect(api().data.value).toBeUndefined();
  });

  it("fetches /api/portfolio/:address and exposes the response as data", async () => {
    const portfolio: PortfolioDto = {
      totalValue: 5000,
      totalValueChange24h: 0,
      totalValueChangePercent24h: 0,
      tokens: [],
    };
    network.mockImplementation(async () => answer(200, portfolio));

    const { api } = await setupPortfolio({ address: ref(ADDRESS) });
    await flushPromises();

    expect(network).toHaveBeenCalledWith(PORTFOLIO_URL, expect.anything());
    expect(api().data.value).toEqual(portfolio);
  });

  it("returns the demo portfolio without hitting the network when demo=true", async () => {
    const { api } = await setupPortfolio({
      address: ref<string | null>(null),
      demo: ref(true),
    });
    await flushPromises();

    expect(network).not.toHaveBeenCalled();
    expect(api().data.value).toEqual(DEMO_PORTFOLIO);
  });

  it("surfaces fetch errors as a query error", async () => {
    network.mockImplementation(async () =>
      answer(502, { statusCode: 502, message: "Upstream service failed" }),
    );

    const { api } = await setupPortfolio({ address: ref(ADDRESS) });
    await flushPromises();

    expect(api().isError.value).toBe(true);
    expect(api().error.value).toMatchObject({ statusCode: 502 });
  });

  // Intent: a bug fix. ofetch retried each failed GET once by itself, under
  // TanStack's own retries, so one failed load read the endpoint eight times.
  it("reads the Portfolio once per try when every read fails", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    network.mockImplementation(async () =>
      answer(502, { statusCode: 502, message: "Upstream service failed" }),
    );

    const { api } = await setupPortfolio({ address: ref(ADDRESS), client: new QueryClient() });
    await vi.advanceTimersByTimeAsync(60_000);

    // The first try and TanStack's default three retries.
    expect(network).toHaveBeenCalledTimes(4);
    expect(api().isError.value).toBe(true);
  });
});
