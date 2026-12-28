import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import { flushPromises } from "@vue/test-utils";
import { QueryClient, VueQueryPlugin } from "@tanstack/vue-query";
import HoldingPeriodCard from "~/components/holdingPeriod/HoldingPeriodCard.vue";

// Intent: the dashboard card contract, AC-4 — while the Lots load, the card
// shows a skeleton; an empty answer says no tokens yet; a failed read offers
// Try again, which reads again; a 429 counts down from Retry-After (60 seconds
// when it is missing) before offering Try again. The page shows the same states
// through the same component, so the card stands for both.
//
// Intent: when the Session has expired, the app offers one way to connect the
// wallet, at the top right; a card whose read answers 401 or 403 says why it is
// empty, older Lots included, and offers no button.
//
// The network under the real $fetch client is the process boundary. The client
// runs, so the card reads the status and Retry-After from the error it really throws.
const { network, client } = await vi.hoisted(async () => {
  const { createFetch } = await import("ofetch");
  const network = vi.fn<typeof fetch>();
  return { network, client: createFetch({ fetch: network }) };
});
mockNuxtImport("$fetch", () => client);

const ADDRESS = "0x0000000000000000000000000000000000000001";

const uiStubs = {
  UCard: { template: '<section><slot name="header" /><slot /></section>' },
  UIcon: { inheritAttrs: false, props: ["name"], template: '<i :data-icon="name" />' },
  UButton: {
    inheritAttrs: false,
    props: ["to", "label"],
    template: '<a :href="to">{{ label }}<slot /></a>',
  },
  UProgressGroup: { props: ["items"], template: "<div />" },
  UScrollArea: { template: "<div><slot /></div>" },
  USkeleton: { template: "<div />" },
  UEmpty: {
    props: ["title", "description", "actions", "icon"],
    template: `<div>
      <p>{{ title }}</p>
      <p>{{ description }}</p>
      <button v-for="action in actions" :key="action.label" type="button" @click="action.onClick">
        {{ action.label }}
      </button>
    </div>`,
  },
};

function answer(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

const refused = (status: number, headers: Record<string, string> = {}) =>
  answer(status, { statusCode: status, message: "Refused" }, headers);

const mounted: { unmount: () => void }[] = [];

async function mountCard() {
  const queryClient = new QueryClient();
  const wrapper = await mountSuspended(HoldingPeriodCard, {
    props: { address: ADDRESS, demo: false },
    global: { stubs: uiStubs, plugins: [[VueQueryPlugin, { queryClient }]] },
  });
  mounted.push(wrapper);
  await flushPromises();
  return wrapper;
}

type Card = Awaited<ReturnType<typeof mountCard>>;

const button = (wrapper: Card, label: string) =>
  wrapper.findAll("button").find(b => b.text() === label);

describe("LotsState", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({
      toFake: ["Date", "setTimeout", "clearTimeout", "setInterval", "clearInterval"],
    });
    vi.setSystemTime(new Date("2026-12-25T12:00:00Z"));
  });

  afterEach(() => {
    mounted.splice(0).forEach(wrapper => wrapper.unmount());
    vi.useRealTimers();
  });

  it("shows a skeleton while the Lots load", async () => {
    network.mockReturnValue(new Promise(() => {}));

    const wrapper = await mountCard();

    expect(wrapper.find("[data-testid='holding-period-loading']").exists()).toBe(true);
  });

  it("says no tokens yet for an empty answer", async () => {
    network.mockImplementation(async () => answer(200, { tokens: [] }));

    const wrapper = await mountCard();

    expect(wrapper.text()).toContain("No tokens yet");
  });

  it("reads again when Try again is pressed after a failed read", async () => {
    network.mockImplementation(async () => refused(500));
    const wrapper = await mountCard();
    await vi.advanceTimersByTimeAsync(1000);
    expect(wrapper.text()).toContain("Couldn’t load your lots");
    const calls = network.mock.calls.length;

    await button(wrapper, "Try again")?.trigger("click");
    await flushPromises();

    expect(network.mock.calls.length).toBe(calls + 1);
  });

  it("counts down the seconds Retry-After asks for", async () => {
    network.mockImplementation(async () => refused(429, { "Retry-After": "42" }));
    const wrapper = await mountCard();

    await vi.advanceTimersByTimeAsync(41_000);

    expect(wrapper.text()).toContain("You can load your lots again in 1 second.");
    expect(button(wrapper, "Try again")).toBeUndefined();
  });

  it("offers Try again once Retry-After has passed", async () => {
    network.mockImplementation(async () => refused(429, { "Retry-After": "42" }));
    const wrapper = await mountCard();

    await vi.advanceTimersByTimeAsync(42_000);

    expect(button(wrapper, "Try again")).toBeDefined();
  });

  it.each([
    ["missing", {}],
    ["unreadable", { "Retry-After": "soon" }],
  ])("waits the limit's 60-second window when Retry-After is %s", async (_case, headers) => {
    network.mockImplementation(async () => refused(429, headers));

    const wrapper = await mountCard();

    expect(wrapper.text()).toContain("You can load your lots again in 60 seconds.");
  });

  it.each([
    [401, "Your session has expired"],
    [403, "Your session is for another wallet"],
  ])("says why it is empty after a %i answer, with no button", async (status, title) => {
    network.mockImplementation(async () => refused(status));

    const wrapper = await mountCard();

    expect(wrapper.text()).toContain(title);
    expect(wrapper.findAll("button")).toHaveLength(0);
  });

  it("replaces loaded Lots once a later read is refused", async () => {
    network.mockImplementation(async () => answer(200, { tokens: [] }));
    const wrapper = await mountCard();
    expect(wrapper.text()).toContain("No tokens yet");
    network.mockImplementation(async () => refused(401));

    await vi.advanceTimersByTimeAsync(10 * 60 * 1000);
    window.dispatchEvent(new Event("visibilitychange"));
    await flushPromises();

    expect(wrapper.text()).toContain("Your session has expired");
    expect(wrapper.text()).not.toContain("No tokens yet");
  });

  it("keeps the message up while a return to the tab reads again without a Session", async () => {
    network.mockImplementation(async () => refused(401));
    const wrapper = await mountCard();
    const reads = network.mock.calls.length;
    network.mockReturnValue(new Promise(() => {}));

    window.dispatchEvent(new Event("visibilitychange"));
    await flushPromises();

    expect(network.mock.calls.length).toBe(reads + 1);
    expect(wrapper.text()).toContain("Your session has expired");
  });
});
