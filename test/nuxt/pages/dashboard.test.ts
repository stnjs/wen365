import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import { flushPromises } from "@vue/test-utils";
import { defineComponent, h, ref } from "vue";
import { QueryClient, VueQueryPlugin } from "@tanstack/vue-query";
import DashboardPage from "~/pages/dashboard.vue";

// Intent: when every Portfolio read of a dashboard load fails, the dashboard
// says the Portfolio could not be loaded and offers to try again, instead of
// showing a $0 net worth and an empty Assets table, which a person with a
// funded Wallet would read as an empty Wallet during a Data provider outage.
//
// The network under the real $fetch client and the wallet's connected account
// sit at the process boundary. TanStack Query runs with its default rule: one
// try, then three retries 1, 2 and 4 seconds apart.
const { network, client } = await vi.hoisted(async () => {
  const { createFetch } = await import("ofetch");
  const network = vi.fn<typeof fetch>();
  return { network, client: createFetch({ fetch: network }) };
});
mockNuxtImport("$fetch", () => client);
vi.mock("@reown/appkit/vue", async original => ({
  ...(await original<typeof import("@reown/appkit/vue")>()),
  useAppKitAccount: () => ref({ address: "0x0000000000000000000000000000000000000001" }),
}));
// The charts draw SVG from measured sizes the test DOM does not have.
vi.mock("@unovis/vue", () => {
  const blank = defineComponent({
    setup:
      (_props, { slots }) =>
      () =>
        h("div", slots.default?.()),
  });
  return {
    VisSingleContainer: blank,
    VisDonut: blank,
    VisTooltip: blank,
    VisXYContainer: blank,
    VisArea: blank,
    VisLine: blank,
    VisAxis: blank,
    VisCrosshair: blank,
  };
});

const PORTFOLIO_URL = "/api/portfolio/0x0000000000000000000000000000000000000001";

const PORTFOLIO: PortfolioDto = {
  totalValue: 9432.5,
  totalValueChange24h: 120.25,
  totalValueChangePercent24h: 1.29,
  tokens: [
    {
      network: "eth-mainnet",
      tokenAddress: null,
      tokenBalance: 2.9,
      tokenMetadata: { symbol: "ETH", decimals: 18, name: "Ethereum", logo: null },
      tokenPrice: 3252.59,
      tokenValue: 9432.5,
      percentage: 100,
    },
  ],
};

function answer(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const upstreamFailed = () => answer(502, { statusCode: 502, message: "Upstream service failed" });

// The Portfolio answers as the test says; Snapshot history fails as well, as in
// an outage, and the Lots belong to the holding-period card's own tests.
function portfolioAnswers(portfolio: () => Response) {
  network.mockImplementation(async input => {
    const url = String(input instanceof Request ? input.url : input);
    return url.endsWith(PORTFOLIO_URL) ? portfolio() : upstreamFailed();
  });
}

const portfolioReads = () =>
  network.mock.calls.filter(([input]) => String(input).endsWith(PORTFOLIO_URL)).length;

const stubs = {
  NuxtLayout: { template: "<div><slot /></div>" },
  UDashboardPanel: { template: '<div><slot name="header" /><slot name="body" /></div>' },
  UDashboardNavbar: { template: "<header />" },
  UDashboardToolbar: { template: '<div><slot name="left" /><slot name="right" /></div>' },
  UTooltip: { template: "<div><slot /></div>" },
  HoldingPeriodCard: { template: "<section />" },
};

async function mountDashboard() {
  const queryClient = new QueryClient();
  const wrapper = await mountSuspended(DashboardPage, {
    global: { stubs, plugins: [[VueQueryPlugin, { queryClient }]] },
  });
  await flushPromises();
  return wrapper;
}

type Dashboard = Awaited<ReturnType<typeof mountDashboard>>;

const tryAgain = (wrapper: Dashboard) =>
  wrapper.findAll("button").find(b => b.text() === "Try again");

const NOT_LOADED = "Couldn’t load your portfolio";

describe("dashboard", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
  });

  afterEach(() => {
    useUserSession().session.value = null;
    vi.useRealTimers();
  });

  it("says the Portfolio could not be loaded only once every read of the load has failed", async () => {
    portfolioAnswers(upstreamFailed);
    const wrapper = await mountDashboard();
    await vi.advanceTimersByTimeAsync(1000);
    expect(wrapper.text()).not.toContain(NOT_LOADED);

    await vi.advanceTimersByTimeAsync(6000);

    expect(wrapper.text()).toContain(NOT_LOADED);
    expect(tryAgain(wrapper)).toBeDefined();
  });

  it("shows the message in place of the net worth once every read has failed", async () => {
    portfolioAnswers(upstreamFailed);
    const wrapper = await mountDashboard();

    await vi.advanceTimersByTimeAsync(7000);

    expect(wrapper.text()).not.toContain("Total Net Worth");
  });

  it.each([
    ["while the reads of the load are retried", 1000],
    ["once every read has failed", 7000],
  ])("shows no figures of an empty Portfolio %s", async (_case, ms) => {
    portfolioAnswers(upstreamFailed);
    const wrapper = await mountDashboard();

    await vi.advanceTimersByTimeAsync(ms);

    expect(wrapper.text()).not.toContain("$0");
    expect(wrapper.text()).not.toContain("No data");
  });

  it("keeps the message up while Try again reads", async () => {
    portfolioAnswers(upstreamFailed);
    const wrapper = await mountDashboard();
    await vi.advanceTimersByTimeAsync(7000);

    await tryAgain(wrapper)?.trigger("click");
    await vi.advanceTimersByTimeAsync(1000);

    expect(wrapper.text()).toContain(NOT_LOADED);
  });

  it("shows the Portfolio once Try again reads it", async () => {
    portfolioAnswers(upstreamFailed);
    const wrapper = await mountDashboard();
    await vi.advanceTimersByTimeAsync(7000);
    const reads = portfolioReads();
    portfolioAnswers(() => answer(200, PORTFOLIO));

    await tryAgain(wrapper)?.trigger("click");
    await flushPromises();

    expect(portfolioReads()).toBe(reads + 1);
    expect(wrapper.text()).not.toContain(NOT_LOADED);
    expect(wrapper.text()).toContain("$9,432");
  });

  it("keeps a loaded Portfolio on screen when a later refresh fails", async () => {
    portfolioAnswers(() => answer(200, PORTFOLIO));
    const wrapper = await mountDashboard();
    portfolioAnswers(upstreamFailed);
    const reads = portfolioReads();

    window.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(7000);

    expect(portfolioReads()).toBeGreaterThan(reads);
    expect(wrapper.text()).not.toContain(NOT_LOADED);
    expect(wrapper.text()).toContain("$9,432");
  });

  it("reads the Portfolio again once a slow sign-in brings a Session", async () => {
    portfolioAnswers(() => answer(401, { statusCode: 401, message: "Unauthorized" }));
    const wrapper = await mountDashboard();
    await vi.advanceTimersByTimeAsync(7000);
    portfolioAnswers(() => answer(200, PORTFOLIO));

    useUserSession().session.value = {
      id: "session-1",
      user: { address: "0x0000000000000000000000000000000000000001", chainId: 1 },
    };
    await flushPromises();

    expect(wrapper.text()).toContain("$9,432");
  });
});
