import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import { flushPromises } from "@vue/test-utils";
import { QueryClient, VueQueryPlugin } from "@tanstack/vue-query";
import HoldingPeriodCard from "~/components/holdingPeriod/HoldingPeriodCard.vue";
import { lotExplorerLink } from "~/components/holdingPeriod/holdingPeriodView";
import { makeDatedLot } from "../../../factories/lots";

// Intent: the dashboard card contract, AC-1 — the bar splits today's value into
// long-term now (Long-term date today or earlier), within 90 days (1 to 90 days
// left), later (more than 90) and no date (undated Lots and too-long Tokens at
// their whole value), and says every dated Lot is long-term when none counts
// down. Amended on review of the pull request: Next up shows the three soonest
// upcoming Lots and counts them all ("3 of 8 lots"), each row with its amount,
// today's value and Network. Every dollar value shows two decimals, or none
// when both are zero, as everywhere else in the app.
//
// Instants sit at local noon, so each calendar date is the one written in any
// time zone the runner uses. Today is 25 Dec 2026, and a Lot becomes long-term
// one year and a day after its purchase date.
const { mockFetch } = vi.hoisted(() => ({ mockFetch: vi.fn() }));
mockNuxtImport("$fetch", () => mockFetch);

const ADDRESS = "0x0000000000000000000000000000000000000001";

const uiStubs = {
  UCard: { template: '<section><slot name="header" /><slot /></section>' },
  UIcon: { inheritAttrs: false, props: ["name"], template: '<i :data-icon="name" />' },
  UButton: {
    inheritAttrs: false,
    props: ["to", "label"],
    template: '<a :href="to">{{ label }}<slot /></a>',
  },
  UProgressGroup: {
    props: ["items", "max"],
    template: `<ul data-testid="holding-period-bar">
      <li v-for="(item, index) in items" :key="index"><slot name="item" :item="item" /></li>
    </ul>`,
  },
  USkeleton: { template: '<div data-testid="skeleton" />' },
  UScrollArea: { template: "<div><slot /></div>" },
  UUser: {
    props: ["name", "description", "avatar"],
    template:
      '<div><p>{{ name }}</p><p><slot name="description">{{ description }}</slot></p></div>',
  },
  UEmpty: {
    props: ["title", "description", "actions", "icon"],
    template: "<div><p>{{ title }}</p><p>{{ description }}</p></div>",
  },
};

function base(symbol: string, network: NetworkId, tokenBalance: number, tokenValue: number) {
  return {
    network,
    tokenAddress: `0x${symbol.toLowerCase().padStart(40, "0")}`,
    tokenMetadata: { symbol, name: symbol, decimals: 18, logo: null },
    tokenPrice: 1,
    tokenBalance,
    tokenValue,
  };
}

function token(symbol: string, lots: LotDto[], network: NetworkId = "eth-mainnet"): TokenLotsDto {
  const balance = lots.reduce((sum, lot) => sum + lot.amount, 0);
  const value = lots.reduce((sum, lot) => sum + lot.value, 0);
  return { ...base(symbol, network, balance, value), historyTooLong: false, lots };
}

function tooLongToken(symbol: string, tokenValue: number): TokenLotsDto {
  return { ...base(symbol, "arb-mainnet", 10, tokenValue), historyTooLong: true };
}

async function mountCard(lots: LotsDto, demo = false) {
  mockFetch.mockResolvedValue(lots);
  const queryClient = new QueryClient();
  const wrapper = await mountSuspended(HoldingPeriodCard, {
    props: { address: demo ? null : ADDRESS, demo },
    global: { stubs: uiStubs, plugins: [[VueQueryPlugin, { queryClient }]] },
  });
  await flushPromises();
  return wrapper;
}

function barItem(wrapper: Awaited<ReturnType<typeof mountCard>>, label: string) {
  return wrapper
    .findAll("[data-testid='holding-period-bar'] li")
    .find(item => item.text().startsWith(label));
}

describe("HoldingPeriodCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-25T12:00:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("splits today's value by when each Lot turns long-term", async () => {
    const wrapper = await mountCard({
      tokens: [
        token("ETH", [
          makeDatedLot("2025-12-24", 1, 1000),
          makeDatedLot("2026-03-24", 1, 200),
          makeDatedLot("2026-03-25", 1, 30.5),
          { acquiredAt: null, origin: "unknown", amount: 1, value: 4 },
        ]),
        tooLongToken("ARB", 50_000),
      ],
    });

    expect(barItem(wrapper, "Long-term now")?.text()).toMatch(/\$1,000$/);
    expect(barItem(wrapper, "Within 90 days")?.text()).toMatch(/\$200$/);
    expect(barItem(wrapper, "Later")?.text()).toMatch(/\$30\.50$/);
    expect(barItem(wrapper, "No date")?.text()).toMatch(/\$50,004$/);
  });

  it("lists the three soonest upcoming Lots and counts them all", async () => {
    const wrapper = await mountCard({
      tokens: [
        token("ETH", [makeDatedLot("2024-06-01", 3, 900), makeDatedLot("2026-09-01", 0.5, 1500)]),
        token("LINK", [makeDatedLot("2026-01-10", 2, 30), makeDatedLot("2026-01-10", 7, 105)]),
        token("OP", [makeDatedLot("2026-03-24", 320, 750)], "opt-mainnet"),
      ],
    });

    const items = wrapper.findAll("[data-testid='holding-period-next-up'] li").map(li => li.text());

    expect(items).toEqual([
      expect.stringContaining("7.0000 LINK"),
      expect.stringContaining("2.0000 LINK"),
      expect.stringContaining("320.0000 OP"),
    ]);
    expect(wrapper.text()).toContain("3 of 4 lots");
  });

  it("describes each upcoming Lot in its row", async () => {
    const wrapper = await mountCard({
      tokens: [token("OP", [makeDatedLot("2026-03-24", 320, 750)], "opt-mainnet")],
    });

    const item = wrapper.find("[data-testid='holding-period-next-up'] li").text();

    expect(item).toContain("320.0000 OP");
    expect(item).toContain("$750 · Optimism");
    expect(item).toContain("Mar 25, 2027");
    expect(item).toContain("90 days left");
  });

  it("says every dated Lot is long-term when none counts down", async () => {
    const wrapper = await mountCard({
      tokens: [token("ETH", [makeDatedLot("2024-06-01", 3, 900)])],
    });

    expect(wrapper.find("[data-testid='holding-period-next-up']").exists()).toBe(false);
    expect(wrapper.text()).toContain("Every dated lot is long-term");
    expect(barItem(wrapper, "Long-term now")?.text()).toMatch(/\$900$/);
  });

  // Intent: the lot-explorer-links contract, AC-4 and AC-5 — outside demo mode
  // each Next up row is one link to its Lot's explorer page, opened in a new
  // tab, whose accessible name holds the Lot's amount, Token symbol and
  // explorer and says it opens a new tab; demo Lots are no links.
  it("links each Next up row to its Lot's explorer page in a new tab", async () => {
    const lot = makeDatedLot("2026-02-05", 1.4, 4543.17, "transfer", {
      network: "matic-mainnet",
      transactionHash: `0x${"5e".repeat(32)}`,
    });
    const weth = token("WETH", [lot], "matic-mainnet");
    const wrapper = await mountCard({ tokens: [weth] });

    const link = wrapper.find("[data-testid='holding-period-next-up'] a[href]");

    expect(link.attributes("href")).toBe(lotExplorerLink(lot, weth, ADDRESS)?.href);
    expect(link.attributes("target")).toBe("_blank");
    expect(link.attributes("rel")).toContain("noopener");
    expect(link.text()).toContain("1.4000 WETH");
    expect(link.text()).toContain("43 days left");
  });

  it("says which Lot a Next up link opens, on which explorer, in a new tab", async () => {
    const lot = makeDatedLot("2026-02-05", 1.4, 4543.17, "transfer", {
      network: "matic-mainnet",
      transactionHash: `0x${"5e".repeat(32)}`,
    });
    const wrapper = await mountCard({ tokens: [token("WETH", [lot], "matic-mainnet")] });

    const name = wrapper.find("[data-testid='holding-period-next-up'] a[href]").text();

    expect(name).toContain("1.4000 WETH");
    expect(name).toContain("PolygonScan");
    expect(name).toContain("opens in a new tab");
  });

  it("links no Next up row in demo mode", async () => {
    const wrapper = await mountCard({ tokens: [] }, true);

    const list = wrapper.find("[data-testid='holding-period-next-up']");

    expect(list.text()).toContain("days left");
    expect(list.findAll("a[href]")).toHaveLength(0);
  });
});
