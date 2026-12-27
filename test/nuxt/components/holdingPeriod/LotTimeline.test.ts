import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import LotTimeline from "~/components/holdingPeriod/LotTimeline.vue";
import { upcomingLots, viewTokens } from "~/components/holdingPeriod/holdingPeriodView";
import { buildDemoLots } from "~/utils/demoLots";
import { makeDatedLot } from "../../../factories/lots";
import { accessibleName } from "../../accessibleName";

// Intent: the lot-explorer-links contract, as amended on review of the pull
// request — outside demo mode each mark of the timeline links to its Lot's
// arrival on the explorer in a new tab, and a mark of several Lots opens a
// menu with one such link per Lot; each link's accessible name holds the
// Lot's amount, Token symbol and explorer and says it opens a new tab.
//
// Instants sit at local noon, so each calendar date is the one written in any
// time zone the runner uses. Today is 25 Dec 2026; happy-dom's 1024 px window
// shows the timeline's time axis, not its narrow list.

const uiStubs = {
  UCard: { template: '<section><slot name="header" /><slot /></section>' },
  UIcon: { inheritAttrs: false, props: ["name"], template: '<i :data-icon="name" />' },
  // Keeps the parts of UDropdownMenu's interface the timeline uses: the
  // trigger in the default slot, and per item its link (`to`, `target`), its
  // `item-label` slot and its description.
  UDropdownMenu: {
    props: ["items"],
    template: `<div>
      <slot />
      <ul data-testid="mark-menu">
        <li v-for="(item, index) in items" :key="index">
          <a :href="item.to" :target="item.target">
            <slot name="item-label" :item="item">{{ item.label }}</slot>
            <span>{{ item.description }}</span>
          </a>
        </li>
      </ul>
    </div>`,
  },
};

const ADDRESS = "0x00000000000000000000000000000000000000aa";

function token(symbol: string, network: NetworkId, lots: LotDto[]): TokenLotsDto {
  return {
    network,
    tokenAddress: null,
    tokenMetadata: { symbol, name: symbol, decimals: 18, logo: null },
    tokenPrice: 1,
    tokenBalance: lots.reduce((sum, lot) => sum + lot.amount, 0),
    tokenValue: lots.reduce((sum, lot) => sum + lot.value, 0),
    historyTooLong: false,
    lots,
  };
}

const arrival = (network: NetworkId, byte: string): LotArrival => ({
  network,
  transactionHash: `0x${byte.repeat(32)}`,
});

async function mountTimeline(tokens: TokenLotsDto[], address: string | null = ADDRESS) {
  return mountSuspended(LotTimeline, {
    props: { upcoming: upcomingLots(viewTokens(tokens, new Date(), address)), today: "2026-12-25" },
    global: { stubs: uiStubs },
  });
}

const markLinks = (wrapper: Awaited<ReturnType<typeof mountTimeline>>) =>
  wrapper.findAll("a[href]").filter(link => !link.element.closest("[data-testid='mark-menu']"));

describe("LotTimeline", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-25T12:00:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("links each mark of one Lot to its arrival on the explorer in a new tab", async () => {
    const wrapper = await mountTimeline([
      token("WETH", "matic-mainnet", [
        makeDatedLot("2026-02-05", 1.4, 4543.17, "transfer", arrival("matic-mainnet", "5e")),
      ]),
      token("ETH", "eth-mainnet", [
        makeDatedLot("2026-06-04", 1.5, 4867.68, "transfer", arrival("eth-mainnet", "3c")),
      ]),
    ]);

    expect(
      markLinks(wrapper).map(link => [link.attributes("href"), link.attributes("target")]),
    ).toEqual([
      [`https://polygonscan.com/tx/0x${"5e".repeat(32)}`, "_blank"],
      [`https://etherscan.io/tx/0x${"3c".repeat(32)}`, "_blank"],
    ]);
  });

  it("says which Lot a mark's link opens, on which explorer, in a new tab", async () => {
    const wrapper = await mountTimeline([
      token("WETH", "matic-mainnet", [
        makeDatedLot("2026-02-05", 1.4, 4543.17, "transfer", arrival("matic-mainnet", "5e")),
      ]),
    ]);

    const [link] = markLinks(wrapper);
    const name = link ? accessibleName(link) : "";

    expect(name).toContain("1.4000 WETH");
    expect(name).toContain("PolygonScan");
    expect(name).toContain("opens in a new tab");
  });

  it("lists each Lot of a mark of several in a menu, each linking to its arrival", async () => {
    const wrapper = await mountTimeline([
      token("ETH", "eth-mainnet", [
        makeDatedLot("2026-09-10", 2, 6490.24, "transfer", arrival("eth-mainnet", "4d")),
        makeDatedLot("2026-09-23", 1.5, 4867.68, "transfer", arrival("eth-mainnet", "6f")),
      ]),
    ]);

    const items = wrapper.findAll("[data-testid='mark-menu'] a");

    expect(markLinks(wrapper)).toHaveLength(0);
    expect(
      items.map(item => [item.attributes("href"), item.attributes("target"), item.text()]),
    ).toMatchObject([
      [
        `https://etherscan.io/tx/0x${"4d".repeat(32)}`,
        "_blank",
        expect.stringContaining("Long-term on Sep 11, 2027"),
      ],
      [
        `https://etherscan.io/tx/0x${"6f".repeat(32)}`,
        "_blank",
        expect.stringContaining("Long-term on Sep 24, 2027"),
      ],
    ]);
  });

  it("says which Lot each menu item opens, on which explorer, in a new tab", async () => {
    const wrapper = await mountTimeline([
      token("ETH", "eth-mainnet", [
        makeDatedLot("2026-09-10", 2, 6490.24, "transfer", arrival("eth-mainnet", "4d")),
        makeDatedLot("2026-09-23", 1.5, 4867.68, "transfer", arrival("eth-mainnet", "6f")),
      ]),
    ]);

    const names = wrapper.findAll("[data-testid='mark-menu'] a").map(accessibleName);

    expect(names).toEqual([
      expect.stringMatching(/2\.0000 ETH.*Etherscan.*opens in a new tab/),
      expect.stringMatching(/1\.5000 ETH.*Etherscan.*opens in a new tab/),
    ]);
  });

  it("links no mark in demo mode", async () => {
    const wrapper = await mountTimeline(buildDemoLots().tokens, null);

    expect(wrapper.text()).toContain("· 2 lots");
    expect(wrapper.findAll("a[href]")).toHaveLength(0);
    expect(wrapper.find("[data-testid='mark-menu']").exists()).toBe(false);
  });
});
