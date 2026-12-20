import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import HoldingPeriodCard from "~/components/holdings/HoldingPeriodCard.vue";

// Intent: the approved tracker contract, AC-7 — one row per Token, soonest
// upcoming Long-term date first, expanding into Lots; neutral "long-term"
// wording; loading, error, empty and expired-Session states.
//
// Instants sit at 12:00 UTC so the calendar date is the same in every time
// zone from UTC-11 to UTC+11, whatever zone the test runner uses.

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
};

const meta = (symbol: string) => ({ symbol, name: symbol, decimals: 18, logo: null });
const lot = (
  acquiredAt: string | null,
  amount: number,
  value: number,
  origin: LotOrigin = "transfer",
): LotDto => ({
  acquiredAt,
  amount,
  value,
  origin,
  txHash: null,
});
const token = (
  symbol: string,
  lots: LotDto[],
  overrides: Partial<TokenHoldingsDto> = {},
): TokenHoldingsDto => ({
  network: "eth-mainnet",
  tokenAddress: `0x${symbol.toLowerCase().padStart(40, "0")}`,
  tokenMetadata: meta(symbol),
  tokenPrice: 1,
  historyTooLong: false,
  lots,
  ...overrides,
});

const HOLDINGS: HoldingsDto = {
  tokens: [
    token("POL", [lot("2024-05-01T12:00:00Z", 10, 8, "swap")]),
    token("ARB", [], { historyTooLong: true }),
    token("UNK", [lot(null, 3, 10, "unknown")]),
    token("LINK", [lot("2026-01-01T12:00:00Z", 5, 70, "swap")]),
    token("ETH", [
      lot("2024-01-10T12:00:00Z", 1, 3000, "swap"),
      lot("2025-12-24T12:00:00Z", 0.5, 1500, "bridge"),
    ]),
  ],
};

async function mountCard(props: Record<string, unknown>) {
  return mountSuspended(HoldingPeriodCard, { props, global: { stubs: uiStubs } });
}

const rowButtons = (wrapper: Awaited<ReturnType<typeof mountCard>>) =>
  wrapper.findAll("li > button");

function rowButton(wrapper: Awaited<ReturnType<typeof mountCard>>, index: number) {
  const button = rowButtons(wrapper)[index];
  if (!button) throw new Error(`No row ${index}`);
  return button;
}

describe("HoldingPeriodCard", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-20T12:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("orders Tokens by the soonest upcoming Long-term date, then all long-term, then undated", async () => {
    const wrapper = await mountCard({ holdings: HOLDINGS });

    const symbols = wrapper.findAll("[data-testid='row-symbol']").map(s => s.text());

    expect(symbols).toEqual(["ETH", "LINK", "POL", "UNK", "ARB"]);
  });

  it("sums up each row with its next Long-term date and days left", async () => {
    const wrapper = await mountCard({ holdings: HOLDINGS });

    const summaries = wrapper.findAll("[data-testid='row-summary']").map(s => s.text());

    expect(summaries).toEqual([
      "Long-term 25 Dec 2026 · 5 days",
      "Long-term 2 Jan 2027 · 13 days",
      "All dated Lots long-term",
      "Date unknown",
      "History too long",
    ]);
  });

  it("expands a row into its Lots with purchase date, amount, value, Long-term date and days left", async () => {
    const wrapper = await mountCard({ holdings: HOLDINGS });

    await rowButton(wrapper, 0).trigger("click");

    const cells = wrapper
      .findAll("[data-testid='lot-row']")
      .map(r => r.findAll("td").map(td => td.text()));
    expect(cells).toEqual([
      ["10 Jan 2024Bought or swapped", "1.0000$3,000.00", "$3,000.00", "11 Jan 2025", "Long-term"],
      [
        "24 Dec 2025Carried across Networks",
        "0.500000$1,500.00",
        "$1,500.00",
        "25 Dec 2026",
        "5 days",
      ],
    ]);
    expect(rowButton(wrapper, 0).attributes("aria-expanded")).toBe("true");
  });

  it("shows a Lot without a known purchase date as date unknown with no countdown", async () => {
    const wrapper = await mountCard({ holdings: HOLDINGS });

    await rowButton(wrapper, 3).trigger("click");

    const cells = wrapper
      .findAll("[data-testid='lot-row']")
      .map(r => r.findAll("td").map(td => td.text()));
    expect(cells).toEqual([
      ["Date unknownNot in the transfer history", "3.0000$10.00", "$10.00", "—", "—"],
    ]);
  });

  it("explains a Token whose history is too long instead of listing Lots", async () => {
    const wrapper = await mountCard({ holdings: HOLDINGS });

    await rowButton(wrapper, 4).trigger("click");

    expect(wrapper.text()).toContain(
      "History too long: this Network has too many transfers to date these Lots.",
    );
    expect(wrapper.findAll("[data-testid='lot-row']")).toHaveLength(0);
  });

  it("says long-term and never tax-free", async () => {
    const wrapper = await mountCard({ holdings: HOLDINGS });
    for (const button of rowButtons(wrapper)) await button.trigger("click");

    expect(wrapper.text()).toContain("Long-term");
    expect(wrapper.text().toLowerCase()).not.toContain("tax-free");
  });

  it("shows placeholders while loading", async () => {
    const wrapper = await mountCard({ isLoading: true });

    expect(wrapper.findAll("[data-testid='skeleton']").length).toBeGreaterThan(0);
  });

  it("offers a retry after a failed load", async () => {
    const wrapper = await mountCard({ isError: true });

    await wrapper.get("button").trigger("click");

    expect(wrapper.text()).toContain("Your Lots could not be loaded.");
    expect(wrapper.emitted("retry")).toHaveLength(1);
  });

  it("asks to connect again when the Session has ended", async () => {
    const wrapper = await mountCard({ isError: true, isUnauthorized: true });

    expect(wrapper.text()).toContain(
      "Your Session has ended. Connect your wallet again to view your Lots.",
    );
  });

  it("says there is nothing to track for an empty Portfolio", async () => {
    const wrapper = await mountCard({ holdings: { tokens: [] } });

    expect(wrapper.text()).toContain("No Tokens to track yet.");
  });
});
