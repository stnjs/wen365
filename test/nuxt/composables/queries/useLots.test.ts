import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { defineComponent, h, ref, type MaybeRef } from "vue";
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import { flushPromises } from "@vue/test-utils";
import { QueryClient, VueQueryPlugin } from "@tanstack/vue-query";
import { useLots } from "~/composables/queries/useLots";

// Intent: the dashboard card contract, AC-5 — the card and page share one read
// of /api/portfolio/:address/lots for 10 minutes, a 4xx answer is never retried
// and a 5xx answer is retried once at most, so a load spends at most two of the
// endpoint's ten reads a minute (ADR-0007).
//
// $fetch is the real HTTP client Nuxt ships (ofetch) with the network under it
// stood in, so a retry inside the client counts as a read, as the endpoint's
// per-IP limit counts it. A stand-in for $fetch itself hid the client's own retry.
//
// The server also answers what Session the browser's cookie holds, which a
// refused read asks for; `network` sees the Lots reads alone.
const { network, client, server } = await vi.hoisted(async () => {
  const { createFetch } = await import("ofetch");
  const network = vi.fn<typeof fetch>();
  const server: { session: object | null } = { session: null };
  const client = createFetch({
    fetch: async (input, init) =>
      String(input) === "/api/_auth/session"
        ? Response.json(server.session ?? {})
        : network(input, init),
  });
  return { network, client, server };
});
mockNuxtImport("$fetch", () => client);

const ADDRESS = "0x0000000000000000000000000000000000000001";
const OTHER_ADDRESS = "0x0000000000000000000000000000000000000002";
const LOTS_URL = `/api/portfolio/${ADDRESS}/lots`;

function answer(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const refused = (status: number) => answer(status, { statusCode: status, message: "Refused" });
// For reads past the expected ones: a loop of reads then fails a count instead of
// hanging the run.
const unanswered = new Promise<Response>(() => {});

function makeClient() {
  // The app's own client keeps TanStack's defaults; the Lots query must set its
  // retry and cache rules itself, so this client keeps the defaults too.
  return new QueryClient();
}

function signInAs(address: string) {
  const session = { id: "session-1", user: { address, chainId: 1 } };
  server.session = session;
  useUserSession().session.value = session;
}

function signOut() {
  server.session = null;
  useUserSession().session.value = null;
}

const mounted: { unmount: () => void }[] = [];

async function mountConsumer(
  queryClient: QueryClient,
  address: MaybeRef<string | null>,
  demo = false,
) {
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
    vi.resetAllMocks();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    vi.setSystemTime(new Date("2026-12-25T12:00:00Z"));
  });

  afterEach(() => {
    mounted.splice(0).forEach(wrapper => wrapper.unmount());
    signOut();
    vi.useRealTimers();
  });

  it("reads the Lots of the connected Address", async () => {
    const lots: LotsDto = { tokens: [] };
    network.mockImplementation(async () => answer(200, lots));

    const { api } = await mountConsumer(makeClient(), ADDRESS);
    await flushPromises();

    expect(network).toHaveBeenCalledWith(LOTS_URL, expect.anything());
    expect(api().data.value).toEqual(lots);
  });

  it("reads nothing without a connected Address", async () => {
    await mountConsumer(makeClient(), null);
    await flushPromises();

    expect(network).not.toHaveBeenCalled();
  });

  it("reads nothing in demo mode", async () => {
    const { api } = await mountConsumer(makeClient(), ADDRESS, true);
    await flushPromises();

    expect(network).not.toHaveBeenCalled();
    expect(api().data.value?.tokens.length).toBeGreaterThan(0);
  });

  it("shares one read between the card and the page for 10 minutes", async () => {
    network.mockImplementation(async () => answer(200, { tokens: [] }));
    const queryClient = makeClient();

    const card = await mountConsumer(queryClient, ADDRESS);
    const page = await mountConsumer(queryClient, ADDRESS);
    await flushPromises();
    // Away from both, as on the landing page, for longer than TanStack's
    // default five minutes of keeping an unwatched answer.
    card.wrapper.unmount();
    page.wrapper.unmount();
    await vi.advanceTimersByTimeAsync(9 * 60 * 1000);
    await mountConsumer(queryClient, ADDRESS);
    window.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("focus"));
    await flushPromises();

    expect(network).toHaveBeenCalledTimes(1);
  });

  it.each([401, 403, 429])("reads once for a %i answer", async status => {
    network.mockImplementation(async () => refused(status));

    const { api } = await mountConsumer(makeClient(), ADDRESS);
    await vi.advanceTimersByTimeAsync(60_000);

    expect(network).toHaveBeenCalledTimes(1);
    expect(api().isError.value).toBe(true);
  });

  it("reads again after a refused read once the person signs in", async () => {
    const lots: LotsDto = { tokens: [] };
    network
      .mockImplementationOnce(async () => refused(401))
      .mockImplementationOnce(async () => answer(200, lots));

    const { api } = await mountConsumer(makeClient(), ADDRESS);
    await flushPromises();
    signInAs(ADDRESS);
    await flushPromises();

    expect(network).toHaveBeenCalledTimes(2);
    expect(api().data.value).toEqual(lots);
  });

  it("reads again when a read under way at sign-in is refused", async () => {
    const lots: LotsDto = { tokens: [] };
    let answerFirstRead!: (response: Response) => void;
    network
      .mockImplementationOnce(() => new Promise(resolve => (answerFirstRead = resolve)))
      .mockImplementationOnce(async () => answer(200, lots));

    const { api } = await mountConsumer(makeClient(), ADDRESS);
    await flushPromises();
    signInAs(ADDRESS);
    await flushPromises();
    answerFirstRead(refused(401));
    await flushPromises();

    expect(network).toHaveBeenCalledTimes(2);
    expect(api().data.value).toEqual(lots);
  });

  // Intent: a bug fix. A view opened while a read from before sign-in is under
  // way joins that read, and its refusal still earns the one more read.
  it("reads again when the view that saw sign-in closes before the read is refused", async () => {
    const lots: LotsDto = { tokens: [] };
    let answerFirstRead!: (response: Response) => void;
    network
      .mockImplementationOnce(() => new Promise(resolve => (answerFirstRead = resolve)))
      .mockImplementationOnce(async () => answer(200, lots));
    const queryClient = makeClient();

    const card = await mountConsumer(queryClient, ADDRESS);
    await flushPromises();
    signInAs(ADDRESS);
    await flushPromises();
    // View all before the read answers: the page joins the read, the card closes.
    const page = await mountConsumer(queryClient, ADDRESS);
    card.wrapper.unmount();
    answerFirstRead(refused(401));
    await flushPromises();

    expect(network).toHaveBeenCalledTimes(2);
    expect(page.api().data.value).toEqual(lots);
  });

  // Intent: a bug fix. Leaving the dashboard and coming back while the read
  // from before sign-in is under way joins that read, and its refusal still
  // earns the one more read.
  it("reads again when a view opened after every view closed joins the read refused after sign-in", async () => {
    const lots: LotsDto = { tokens: [] };
    let answerFirstRead!: (response: Response) => void;
    network
      .mockImplementationOnce(() => new Promise(resolve => (answerFirstRead = resolve)))
      .mockImplementationOnce(async () => answer(200, lots));
    const queryClient = makeClient();

    const card = await mountConsumer(queryClient, ADDRESS);
    await flushPromises();
    signInAs(ADDRESS);
    await flushPromises();
    card.wrapper.unmount();
    const page = await mountConsumer(queryClient, ADDRESS);
    answerFirstRead(refused(401));
    await flushPromises();

    expect(network).toHaveBeenCalledTimes(2);
    expect(page.api().data.value).toEqual(lots);
  });

  // Intent: a bug fix. A read from before sign-in refused while neither the
  // card nor the page is open spends its one more read: a view opened later
  // reads once, and its refusal is the server's answer to the Session.
  it("reads once in a view opened after the read from before sign-in was refused unwatched", async () => {
    let answerFirstRead!: (response: Response) => void;
    network
      .mockImplementationOnce(() => new Promise(resolve => (answerFirstRead = resolve)))
      .mockImplementationOnce(async () => refused(401))
      .mockReturnValue(unanswered);
    const queryClient = makeClient();

    const card = await mountConsumer(queryClient, ADDRESS);
    await flushPromises();
    signInAs(ADDRESS);
    await flushPromises();
    card.wrapper.unmount();
    answerFirstRead(refused(401));
    await flushPromises();
    await mountConsumer(queryClient, ADDRESS);
    await vi.advanceTimersByTimeAsync(60_000);

    expect(network).toHaveBeenCalledTimes(2);
  });

  it("reads once more after sign-in when the server keeps refusing", async () => {
    let answerFirstRead!: (response: Response) => void;
    network
      .mockImplementationOnce(() => new Promise(resolve => (answerFirstRead = resolve)))
      .mockImplementationOnce(async () => refused(401))
      .mockReturnValue(unanswered);

    await mountConsumer(makeClient(), ADDRESS);
    await flushPromises();
    signInAs(ADDRESS);
    await flushPromises();
    answerFirstRead(refused(401));
    await vi.advanceTimersByTimeAsync(60_000);

    expect(network).toHaveBeenCalledTimes(2);
  });

  // Intent: a refused read is not repeated until the person signs in. AppKit gives
  // the Address a moment after the view opens, which is no sign-in.
  it("reads once when the Address arrives late and the Session has expired", async () => {
    signInAs(ADDRESS);
    server.session = null;
    network.mockImplementationOnce(async () => refused(401)).mockReturnValue(unanswered);
    const address = ref<string | null>(null);
    await mountConsumer(makeClient(), address);

    address.value = ADDRESS;
    await vi.advanceTimersByTimeAsync(60_000);

    expect(network).toHaveBeenCalledTimes(1);
  });

  // Intent: a bug fix. AppKit signs the old wallet out when the wallet switches,
  // and a refused read then went out again with no Session to try with.
  it("reads nothing more after a refused read when the person signs out", async () => {
    network.mockImplementation(async () => refused(403));
    signInAs(OTHER_ADDRESS);
    await mountConsumer(makeClient(), ADDRESS);
    await flushPromises();

    signOut();
    await vi.advanceTimersByTimeAsync(60_000);

    expect(network).toHaveBeenCalledTimes(1);
  });

  it("reads nothing more when the person signs in and out before a read is refused", async () => {
    let answerFirstRead!: (response: Response) => void;
    network
      .mockImplementationOnce(() => new Promise(resolve => (answerFirstRead = resolve)))
      .mockImplementation(async () => refused(401));
    await mountConsumer(makeClient(), ADDRESS);
    await flushPromises();
    signInAs(ADDRESS);
    await flushPromises();

    signOut();
    await flushPromises();
    answerFirstRead(refused(401));
    await vi.advanceTimersByTimeAsync(60_000);

    expect(network).toHaveBeenCalledTimes(1);
  });

  it("gives up after a second read for a 5xx answer", async () => {
    network.mockImplementation(async () => refused(500));

    const { api } = await mountConsumer(makeClient(), ADDRESS);
    await vi.advanceTimersByTimeAsync(60_000);

    expect(network).toHaveBeenCalledTimes(2);
    expect(api().isError.value).toBe(true);
  });

  it("reads twice when no answer comes back", async () => {
    network.mockRejectedValue(new TypeError("Failed to fetch"));

    await mountConsumer(makeClient(), ADDRESS);
    await vi.advanceTimersByTimeAsync(60_000);

    expect(network).toHaveBeenCalledTimes(2);
  });

  it("shows the Lots when the retry after a 5xx answer succeeds", async () => {
    const lots: LotsDto = { tokens: [] };
    network
      .mockImplementationOnce(async () => refused(502))
      .mockImplementationOnce(async () => answer(200, lots));

    const { api } = await mountConsumer(makeClient(), ADDRESS);
    await vi.advanceTimersByTimeAsync(60_000);

    expect(network).toHaveBeenCalledTimes(2);
    expect(api().data.value).toEqual(lots);
  });
});
