import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { defineComponent, h, ref } from "vue";
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import { flushPromises } from "@vue/test-utils";
import { QueryClient, VueQueryPlugin } from "@tanstack/vue-query";
import { useLots } from "~/composables/queries/useLots";

// Intent: the dashboard card contract, AC-5 — the card and page share one read
// of /api/portfolio/:address/lots for 10 minutes, a 4xx answer is never retried
// and a 5xx answer is retried once at most, so a load spends at most two of the
// endpoint's ten reads a minute. $fetch is the process boundary (see
// usePortfolio.test.ts for why it is mocked through mockNuxtImport).
const { mockFetch } = vi.hoisted(() => ({ mockFetch: vi.fn() }));
mockNuxtImport("$fetch", () => mockFetch);

const ADDRESS = "0x0000000000000000000000000000000000000001";

function httpError(status: number) {
  return Object.assign(new Error(`HTTP ${status}`), {
    statusCode: status,
    response: new Response(null, { status }),
  });
}

function makeClient() {
  // The app's own client keeps TanStack's defaults; the Lots query must set its
  // retry rule itself, so this client leaves retry at its default too.
  return new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
}

const mounted: { unmount: () => void }[] = [];

async function mountConsumer(queryClient: QueryClient, address: string | null, demo = false) {
  let api!: ReturnType<typeof useLots>;
  const Harness = defineComponent({
    setup() {
      api = useLots(ref(address), { demo: ref(demo) });
      return () => h("div");
    },
  });
  const wrapper = await mountSuspended(Harness, {
    global: { plugins: [[VueQueryPlugin, { queryClient }]] },
  });
  mounted.push(wrapper);
  return { api: () => api, wrapper };
}

describe("useLots", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    vi.setSystemTime(new Date("2026-12-25T12:00:00Z"));
  });

  afterEach(() => {
    mounted.splice(0).forEach(wrapper => wrapper.unmount());
    useUserSession().session.value = null;
    vi.useRealTimers();
  });

  it("reads the Lots of the connected Address", async () => {
    const lots: LotsDto = { tokens: [] };
    mockFetch.mockResolvedValue(lots);

    const { api } = await mountConsumer(makeClient(), ADDRESS);
    await flushPromises();

    expect(mockFetch).toHaveBeenCalledWith(`/api/portfolio/${ADDRESS}/lots`);
    expect(api().data.value).toEqual(lots);
  });

  it("reads nothing without a connected Address", async () => {
    await mountConsumer(makeClient(), null);
    await flushPromises();

    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("reads nothing in demo mode", async () => {
    const { api } = await mountConsumer(makeClient(), ADDRESS, true);
    await flushPromises();

    expect(mockFetch).not.toHaveBeenCalled();
    expect(api().data.value?.tokens.length).toBeGreaterThan(0);
  });

  it("shares one read between the card and the page for 10 minutes", async () => {
    mockFetch.mockResolvedValue({ tokens: [] });
    const queryClient = makeClient();

    const card = await mountConsumer(queryClient, ADDRESS);
    await mountConsumer(queryClient, ADDRESS);
    await flushPromises();
    card.wrapper.unmount();
    await vi.advanceTimersByTimeAsync(9 * 60 * 1000);
    await mountConsumer(queryClient, ADDRESS);
    window.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("focus"));
    await flushPromises();

    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it.each([401, 403, 429])("does not retry a %i answer", async status => {
    mockFetch.mockRejectedValue(httpError(status));

    const { api } = await mountConsumer(makeClient(), ADDRESS);
    await vi.advanceTimersByTimeAsync(60_000);

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(api().isError.value).toBe(true);
  });

  it("reads again after a refused read once the person signs in", async () => {
    const lots: LotsDto = { tokens: [] };
    mockFetch.mockRejectedValueOnce(httpError(401)).mockResolvedValueOnce(lots);

    const { api } = await mountConsumer(makeClient(), ADDRESS);
    await flushPromises();
    useUserSession().session.value = { id: "session-1", user: { address: ADDRESS, chainId: 1 } };
    await flushPromises();

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(api().data.value).toEqual(lots);
  });

  it("retries a 5xx answer once, then reports the error", async () => {
    mockFetch.mockRejectedValue(httpError(500));

    const { api } = await mountConsumer(makeClient(), ADDRESS);
    await vi.advanceTimersByTimeAsync(60_000);

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(api().isError.value).toBe(true);
  });

  it("retries a failure with no answer once", async () => {
    mockFetch.mockRejectedValue(new TypeError("Failed to fetch"));

    await mountConsumer(makeClient(), ADDRESS);
    await vi.advanceTimersByTimeAsync(60_000);

    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it("shows the Lots when the retry after a 5xx answer succeeds", async () => {
    const lots: LotsDto = { tokens: [] };
    mockFetch.mockRejectedValueOnce(httpError(502)).mockResolvedValueOnce(lots);

    const { api } = await mountConsumer(makeClient(), ADDRESS);
    await vi.advanceTimersByTimeAsync(60_000);

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(api().data.value).toEqual(lots);
  });
});
