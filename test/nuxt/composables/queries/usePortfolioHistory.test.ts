import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { defineComponent, h, ref } from "vue";
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import { QueryClient, VueQueryPlugin } from "@tanstack/vue-query";
import { usePortfolioHistory } from "~/composables/queries/usePortfolioHistory";

// $fetch is the real HTTP client Nuxt ships (ofetch) with the network under it
// stood in, so a retry inside the client counts as a read (test/AGENTS.md).
const { network, client } = await vi.hoisted(async () => {
  const { createFetch } = await import("ofetch");
  const network = vi.fn<typeof fetch>();
  return { network, client: createFetch({ fetch: network }) };
});
mockNuxtImport("$fetch", () => client);

const ADDRESS = "0x0000000000000000000000000000000000000001";

async function mountHistory(queryClient: QueryClient) {
  let api!: ReturnType<typeof usePortfolioHistory>;
  const Harness = defineComponent({
    setup() {
      api = usePortfolioHistory(ref(ADDRESS), { days: ref(30) });
      return () => h("div");
    },
  });
  await mountSuspended(Harness, {
    global: { plugins: [[VueQueryPlugin, { queryClient }]] },
  });
  return { api: () => api };
}

describe("usePortfolioHistory", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // Intent: a bug fix. ofetch retried each failed GET once by itself, under
  // TanStack's own retries, so one failed load read the endpoint eight times.
  it("reads the Portfolio history once per try when every read fails", async () => {
    network.mockImplementation(
      async () =>
        new Response(JSON.stringify({ statusCode: 500, message: "Internal server error" }), {
          status: 500,
          headers: { "content-type": "application/json" },
        }),
    );

    const { api } = await mountHistory(new QueryClient());
    await vi.advanceTimersByTimeAsync(60_000);

    // The first try and TanStack's default three retries.
    expect(network).toHaveBeenCalledTimes(4);
    expect(network).toHaveBeenCalledWith(
      `/api/portfolio/${ADDRESS}/history?days=30`,
      expect.anything(),
    );
    expect(api().isError.value).toBe(true);
  });
});
