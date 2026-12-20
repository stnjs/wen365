import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import HoldingPeriodCard from "~/components/holdingPeriod/HoldingPeriodCard.vue";

// Intent: the approved tracker contract, AC-7 — one row per Token, soonest
// upcoming Long-term date first, expanding into Lots; neutral "long-term"
// wording; loading, error, empty and expired-Session states. The plan behind
// the contract adds that the card repeats the landing page's "Not financial or
// tax advice".
//
// Instants sit at local noon, so each calendar date is the one written in
// whatever time zone the test runner uses.

// Nuxt UI stubs keep the parts of each primitive's interface the card uses:
// UAccordion's `items`, `value-key`, default (trigger) and `body` slots; UTable's
// `data`, `columns` and `<column id>-cell` slots with `row.original`.
const uiStubs = {
  UCard: { template: '<section><slot name="header" /><slot /></section>' },
  UIcon: { inheritAttrs: false, props: ["name"], template: "<i />" },
  USkeleton: { template: '<div data-testid="skeleton" />' },
  UBadge: {
    props: ["color"],
    template: '<span data-testid="badge" :data-color="color"><slot /></span>',
  },
  UButton: {
    emits: ["click"],
    template: '<button type="button" @click="$emit(\'click\')"><slot /></button>',
  },
  UAccordion: {
    props: ["items", "valueKey"],
    data: () => ({ open: [] as string[] }),
    methods: {
      toggle(this: { open: string[] }, value: string) {
        this.open = this.open.includes(value)
          ? this.open.filter(v => v !== value)
          : [...this.open, value];
      },
    },
    template: `<div>
      <div v-for="item in items" :key="item[valueKey]">
        <button type="button" :aria-expanded="open.includes(item[valueKey])" @click="toggle(item[valueKey])">
          <slot :item="item" />
        </button>
        <div v-if="open.includes(item[valueKey])"><slot name="body" :item="item" /></div>
      </div>
    </div>`,
  },
  UTable: {
    props: ["data", "columns"],
    template: `<table><tbody>
      <tr v-for="(original, i) in data" :key="i">
        <td v-for="column in columns" :key="column.id">
          <slot :name="column.id + '-cell'" :row="{ original }" />
        </td>
      </tr>
    </tbody></table>`,
  },
};

const localNoon = (date: string) => new Date(`${date}T12:00:00`).toISOString();

const meta = (symbol: string) => ({ symbol, name: symbol, decimals: 18, logo: null });
const lot = (
  acquiredAt: string | null,
  amount: number,
  value: number,
  origin: LotOrigin = "transfer",
): LotDto => ({ acquiredAt, amount, value, origin });
const token = (
  symbol: string,
  lots: LotDto[],
  overrides: Partial<TokenLotsDto> = {},
): TokenLotsDto => ({
  network: "eth-mainnet",
  tokenAddress: `0x${symbol.toLowerCase().padStart(40, "0")}`,
  tokenMetadata: meta(symbol),
  tokenPrice: 1,
  historyTooLong: false,
  lots,
  ...overrides,
});

const LOTS: LotsDto = {
  tokens: [
    token("POL", [lot(localNoon("2024-05-01"), 10, 8)]),
    token("ARB", [], { historyTooLong: true }),
    token("UNK", [lot(null, 3, 10, "unknown")]),
    token("LINK", [lot(localNoon("2026-01-01"), 5, 70)]),
    token("ETH", [
      lot(localNoon("2024-01-10"), 1, 3000),
      lot(localNoon("2025-12-24"), 0.5, 1500, "bridge"),
    ]),
  ],
};

async function mountCard(props: Record<string, unknown>) {
  return mountSuspended(HoldingPeriodCard, { props, global: { stubs: uiStubs } });
}

type Card = Awaited<ReturnType<typeof mountCard>>;

const rowTriggers = (wrapper: Card) => wrapper.findAll("button[aria-expanded]");

function rowTrigger(wrapper: Card, index: number) {
  const trigger = rowTriggers(wrapper)[index];
  if (!trigger) throw new Error(`No row ${index}`);
  return trigger;
}

// A cell's text includes its phone-width copy (the value under the amount, the
// Long-term date under the days left), which CSS hides from the sm breakpoint up.
const lotCells = (wrapper: Card) =>
  wrapper.findAll("tbody tr").map(r => r.findAll("td").map(td => td.text()));

describe("HoldingPeriodCard", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(localNoon("2026-12-20")));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("orders Tokens by soonest upcoming Long-term date, all long-term next, undated last", async () => {
    const wrapper = await mountCard({ lots: LOTS });

    const symbols = wrapper.findAll("[data-testid='row-symbol']").map(s => s.text());

    expect(symbols).toEqual(["ETH", "LINK", "POL", "UNK", "ARB"]);
  });

  it("sums up each row with its next Long-term date with days left", async () => {
    const wrapper = await mountCard({ lots: LOTS });

    const summaries = wrapper.findAll("[data-testid='row-summary']").map(s => s.text());

    expect(summaries).toEqual([
      "Long-term 25 Dec 2026 · 5 days",
      "Long-term 2 Jan 2027 · 13 days",
      "All dated Lots long-term",
      "Date unknown",
      "History too long",
    ]);
  });

  // Bug: a dashboard left open past midnight kept the previous day's countdowns.
  it("moves the countdowns on when the local day changes", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    vi.setSystemTime(new Date("2026-12-24T23:59:00"));
    const wrapper = await mountCard({ lots: LOTS });
    const ethSummary = () =>
      wrapper
        .findAll("button[aria-expanded]")
        .find(row => row.find("[data-testid='row-symbol']").text() === "ETH")
        ?.find("[data-testid='row-summary']")
        .text();
    expect(ethSummary()).toBe("Long-term 25 Dec 2026 · 1 day");

    vi.advanceTimersByTime(2 * 60_000);
    await nextTick();

    expect(ethSummary()).toBe("All dated Lots long-term");
  });

  it("expands a row into a table of its Lots with their countdowns", async () => {
    const wrapper = await mountCard({ lots: LOTS });

    await rowTrigger(wrapper, 0).trigger("click");

    expect(lotCells(wrapper)).toEqual([
      [
        "10 Jan 2024Arrived by transfer",
        "1.0000$3,000.00",
        "$3,000.00",
        "11 Jan 2025",
        "Long-term 11 Jan 2025",
      ],
      [
        "24 Dec 2025Carried across Networks",
        "0.500000$1,500.00",
        "$1,500.00",
        "25 Dec 2026",
        "5 days25 Dec 2026",
      ],
    ]);
  });

  it("shows a Lot without a known purchase date as date unknown with no countdown", async () => {
    const wrapper = await mountCard({ lots: LOTS });

    await rowTrigger(wrapper, 3).trigger("click");

    expect(lotCells(wrapper)).toEqual([
      ["Date unknownNot in the transfer history", "3.0000$10.00", "$10.00", "—", "—"],
    ]);
  });

  it("explains a Token whose history is too long instead of listing Lots", async () => {
    const wrapper = await mountCard({ lots: LOTS });

    await rowTrigger(wrapper, 4).trigger("click");

    expect(wrapper.text()).toContain(
      "History too long: this Network has too many transfers to date these Lots.",
    );
    expect(wrapper.findAll("tbody tr")).toHaveLength(0);
  });

  it("says long-term, never tax-free", async () => {
    const wrapper = await mountCard({ lots: LOTS });
    for (const trigger of rowTriggers(wrapper)) await trigger.trigger("click");

    expect(wrapper.text()).toContain("Long-term");
    expect(wrapper.text().toLowerCase()).not.toContain("tax-free");
  });

  it("repeats that it is not financial or tax advice", async () => {
    const wrapper = await mountCard({ lots: LOTS });

    expect(wrapper.text()).toContain("Not financial or tax advice.");
  });

  it("shows placeholders while loading", async () => {
    const wrapper = await mountCard({ isLoading: true });

    expect(wrapper.findAll("[data-testid='skeleton']").length).toBeGreaterThan(0);
  });

  it("says the Lots could not be loaded after a failed load", async () => {
    const wrapper = await mountCard({ isError: true });

    expect(wrapper.text()).toContain("Your Lots could not be loaded.");
  });

  it("asks for a retry when its retry button is pressed", async () => {
    const wrapper = await mountCard({ isError: true });

    await wrapper.get("button").trigger("click");

    expect(wrapper.emitted("retry")).toHaveLength(1);
  });

  it("asks to connect again when the Session has ended", async () => {
    const wrapper = await mountCard({ isError: true, isUnauthorized: true });

    expect(wrapper.text()).toContain(
      "Your Session has ended. Connect your wallet again to view your Lots.",
    );
  });

  it("says there is nothing to track for an empty Portfolio", async () => {
    const wrapper = await mountCard({ lots: { tokens: [] } });

    expect(wrapper.text()).toContain("No Tokens to track yet.");
  });
});
