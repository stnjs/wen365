import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import { flushPromises } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import { QueryClient, VueQueryPlugin } from "@tanstack/vue-query";
import DashboardPage from "~/pages/dashboard.vue";

// Intent: when every Portfolio read of a dashboard load fails, the dashboard
// says the Portfolio could not be loaded and offers to try again, instead of
// showing a $0 net worth and an empty Assets table.
//
// Intent: when the server refuses the read with 401 or 403, one message that the
// Session has expired or belongs to another wallet replaces all the cards, and
// the page has one Connect wallet button, at the top right.
//
// The Portfolio query's three retries, 1, 2 and 4 seconds apart, end a failing
// load at 7 seconds.
const { network, client, server, mockSignIn, account } = await vi.hoisted(async () => {
  const { createFetch } = await import("ofetch");
  const { ref } = await import("vue");
  const network = vi.fn<typeof fetch>();
  // What the server answers a refused read's question which Session the browser's
  // cookie holds.
  const server: { session: object | null } = { session: null };
  return {
    network,
    client: createFetch({
      fetch: async (input, init) =>
        String(input) === "/api/_auth/session"
          ? Response.json(server.session ?? {})
          : network(input, init),
    }),
    server,
    mockSignIn: vi.fn(),
    account: ref({ address: "", isConnected: true }),
  };
});
mockNuxtImport("$fetch", () => client);
vi.mock("@reown/appkit-siwe", async original => ({
  ...(await original<typeof import("@reown/appkit-siwe")>()),
  createSIWEConfig: () => ({ signIn: mockSignIn }),
}));
vi.mock("@reown/appkit/vue", async original => ({
  ...(await original<typeof import("@reown/appkit/vue")>()),
  useAppKitAccount: () => account,
  useAppKit: () => ({ open: vi.fn() }),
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

const ADDRESS = "0x0000000000000000000000000000000000000001";
const OTHER_ADDRESS = "0x0000000000000000000000000000000000000002";
const PORTFOLIO_URL = `/api/portfolio/${ADDRESS}`;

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

const refused = (status: number) => answer(status, { statusCode: status, message: "Refused" });
const upstreamFailed = () => answer(502, { statusCode: 502, message: "Upstream service failed" });

// Every other read fails too, as in an outage.
function portfolioAnswers(portfolio: () => Response) {
  network.mockImplementation(async input =>
    String(input).endsWith(PORTFOLIO_URL) ? portfolio() : upstreamFailed(),
  );
}

const portfolioReads = () =>
  network.mock.calls.filter(([input]) => String(input).endsWith(PORTFOLIO_URL)).length;

const stubs = {
  NuxtLayout: { template: "<div><slot /></div>" },
  UDashboardPanel: { template: '<div><slot name="header" /><slot name="body" /></div>' },
  UDashboardNavbar: { template: '<header><slot name="right" /></header>' },
  UDashboardToolbar: { template: '<div><slot name="left" /><slot name="right" /></div>' },
  UTooltip: { template: "<div><slot /></div>" },
  HoldingPeriodCard: { template: "<section />" },
};

const mounted: { unmount: () => void }[] = [];

async function mountDashboard(queryClient = new QueryClient()) {
  const wrapper = await mountSuspended(DashboardPage, {
    global: { stubs, plugins: [[VueQueryPlugin, { queryClient }]] },
  });
  mounted.push(wrapper);
  await flushPromises();
  return wrapper;
}

type Dashboard = Awaited<ReturnType<typeof mountDashboard>>;

const button = (wrapper: Dashboard, label: string) =>
  wrapper.findAll("button").find(b => b.text() === label);
const tryAgain = (wrapper: Dashboard) => button(wrapper, "Try again");

async function pressTryAgain(wrapper: Dashboard) {
  const button = tryAgain(wrapper);
  if (!button) throw new Error("No Try again button on the dashboard");
  await button.trigger("click");
}

const sessionFor = (address: string) => ({ id: "session-1", user: { address, chainId: 1 } });

function signIn() {
  server.session = sessionFor(ADDRESS);
  useUserSession().session.value = sessionFor(ADDRESS);
}

const connectWallet = (wrapper: Dashboard) =>
  wrapper.findAll("button").filter(b => b.text() === "Connect wallet");

const NOT_LOADED = "Couldn’t load your portfolio";

describe("dashboard", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    account.value = { address: ADDRESS, isConnected: true };
    vi.useFakeTimers({
      toFake: ["Date", "setTimeout", "clearTimeout", "setInterval", "clearInterval"],
    });
  });

  afterEach(() => {
    mounted.splice(0).forEach(wrapper => wrapper.unmount());
    server.session = null;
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
    signIn();
    portfolioAnswers(upstreamFailed);
    const wrapper = await mountDashboard();
    await vi.advanceTimersByTimeAsync(7000);
    const reads = portfolioReads();

    await pressTryAgain(wrapper);
    await vi.advanceTimersByTimeAsync(1000);

    expect(portfolioReads()).toBeGreaterThan(reads);
    expect(wrapper.text()).toContain(NOT_LOADED);
  });

  it("shows the Portfolio once Try again reads it", async () => {
    portfolioAnswers(upstreamFailed);
    const wrapper = await mountDashboard();
    await vi.advanceTimersByTimeAsync(7000);
    const reads = portfolioReads();
    portfolioAnswers(() => answer(200, PORTFOLIO));

    await pressTryAgain(wrapper);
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

  // The client still holds the Session it signed in with: nothing tells it that
  // the cookie expired, or that another tab signed in with another wallet.
  describe.each([
    { status: 401, held: null, title: "Your session has expired" },
    {
      status: 403,
      held: sessionFor(OTHER_ADDRESS),
      title: "Your session is for another wallet",
    },
  ])("after a $status answer", ({ status, held, title }) => {
    beforeEach(() => {
      signIn();
      server.session = held;
      portfolioAnswers(() => refused(status));
    });

    it("shows one message in place of all the cards", async () => {
      const wrapper = await mountDashboard();

      expect(wrapper.text()).toContain(title);
      expect(wrapper.text()).not.toContain("Total Net Worth");
      expect(wrapper.text()).not.toContain("Asset Allocation");
      expect(wrapper.find("section").exists()).toBe(false);
    });

    it("offers Connect wallet once, at the top right, and no Try again", async () => {
      const wrapper = await mountDashboard();

      expect(connectWallet(wrapper)).toHaveLength(1);
      expect(wrapper.get("header").text()).toBe("Connect wallet");
      expect(tryAgain(wrapper)).toBeUndefined();
    });

    it("shows the Portfolio and the account menu once the wallet has signed", async () => {
      mockSignIn.mockImplementation(async () => signIn());
      const wrapper = await mountDashboard();
      portfolioAnswers(() => answer(200, PORTFOLIO));

      await connectWallet(wrapper)[0]?.trigger("click");
      await flushPromises();

      expect(wrapper.text()).toContain("$9,432");
      expect(wrapper.text()).not.toContain(title);
      expect(connectWallet(wrapper)).toHaveLength(0);
      expect(wrapper.find("header appkit-account-button").exists()).toBe(true);
    });
  });

  it("keeps the message up while a return to the tab reads again without a Session", async () => {
    portfolioAnswers(() => refused(401));
    const wrapper = await mountDashboard();
    const reads = portfolioReads();
    network.mockReturnValue(new Promise(() => {}));

    window.dispatchEvent(new Event("visibilitychange"));
    await flushPromises();

    expect(portfolioReads()).toBe(reads + 1);
    expect(wrapper.text()).toContain("Your session has expired");
  });

  it("shows the account menu again once another tab has signed the wallet in", async () => {
    portfolioAnswers(() => refused(401));
    const wrapper = await mountDashboard();
    expect(connectWallet(wrapper)).toHaveLength(1);
    server.session = sessionFor(ADDRESS);
    portfolioAnswers(() => answer(200, PORTFOLIO));

    window.dispatchEvent(new Event("visibilitychange"));
    await flushPromises();

    expect(wrapper.text()).toContain("$9,432");
    expect(connectWallet(wrapper)).toHaveLength(0);
  });

  // Intent: a bug fix. A failed look at the Session reads as signed out, and the
  // button then stayed up over every later answer.
  it("shows the account menu again at the next answered read when the Session could not be looked up", async () => {
    portfolioAnswers(() => answer(200, PORTFOLIO));
    const wrapper = await mountDashboard();
    expect(connectWallet(wrapper)).toHaveLength(1);
    server.session = sessionFor(ADDRESS);

    await vi.advanceTimersByTimeAsync(1000);
    window.dispatchEvent(new Event("visibilitychange"));
    await flushPromises();

    expect(connectWallet(wrapper)).toHaveLength(0);
  });

  it("replaces a loaded Portfolio too, and brings it back once the wallet has signed", async () => {
    signIn();
    mockSignIn.mockImplementation(async () => signIn());
    portfolioAnswers(() => answer(200, PORTFOLIO));
    const wrapper = await mountDashboard();
    expect(wrapper.text()).toContain("$9,432");
    server.session = null;
    portfolioAnswers(() => refused(401));

    window.dispatchEvent(new Event("visibilitychange"));
    await flushPromises();

    expect(wrapper.text()).toContain("Your session has expired");
    expect(wrapper.text()).not.toContain("$9,432");
    expect(wrapper.text()).not.toContain("Last updated");
    portfolioAnswers(() => answer(200, PORTFOLIO));
    await connectWallet(wrapper)[0]?.trigger("click");
    await flushPromises();
    expect(wrapper.text()).toContain("$9,432");
    expect(wrapper.text()).not.toContain("Your session has expired");
  });

  it("reads the Portfolio again once a slow sign-in brings a Session", async () => {
    portfolioAnswers(() => refused(401));
    const wrapper = await mountDashboard();
    await vi.advanceTimersByTimeAsync(7000);
    portfolioAnswers(() => answer(200, PORTFOLIO));

    signIn();
    await flushPromises();

    expect(wrapper.text()).toContain("$9,432");
  });

  it("shows no failure while the read after sign-in is under way", async () => {
    portfolioAnswers(() => refused(401));
    const wrapper = await mountDashboard();
    const reads = portfolioReads();
    network.mockReturnValue(new Promise(() => {}));

    signIn();
    await flushPromises();

    expect(portfolioReads()).toBe(reads + 1);
    expect(wrapper.text()).toContain("Total Net Worth");
    expect(wrapper.text()).not.toContain("Your session");
    expect(wrapper.text()).not.toContain(NOT_LOADED);
  });

  it("shows no failure on a return to the dashboard while it reads again", async () => {
    const queryClient = new QueryClient();
    portfolioAnswers(() => refused(401));
    const firstVisit = await mountDashboard(queryClient);
    expect(firstVisit.text()).toContain("Your session");
    firstVisit.unmount();
    const reads = portfolioReads();
    network.mockReturnValue(new Promise(() => {}));

    const wrapper = await mountDashboard(queryClient);

    expect(portfolioReads()).toBe(reads + 1);
    expect(wrapper.text()).toContain("Total Net Worth");
    expect(wrapper.text()).not.toContain("Your session");
    expect(wrapper.text()).not.toContain(NOT_LOADED);
  });

  it("drops the message of one Address when the wallet switches to another", async () => {
    portfolioAnswers(upstreamFailed);
    const wrapper = await mountDashboard();
    await vi.advanceTimersByTimeAsync(7000);
    expect(wrapper.text()).toContain(NOT_LOADED);
    network.mockReturnValue(new Promise(() => {}));

    account.value = { address: OTHER_ADDRESS, isConnected: true };
    await flushPromises();

    expect(network).toHaveBeenCalledWith(`/api/portfolio/${OTHER_ADDRESS}`, expect.anything());
    expect(wrapper.text()).toContain("Total Net Worth");
    expect(wrapper.text()).not.toContain(NOT_LOADED);
  });
});
