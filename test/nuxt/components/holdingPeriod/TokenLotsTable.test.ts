import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import TokenLotsTable from "~/components/holdingPeriod/TokenLotsTable.vue";
import { viewTokens } from "~/components/holdingPeriod/holdingPeriodView";

// Intent: the dashboard card contract, AC-2 — the Holding period page's table
// puts upcoming Tokens first (soonest first), then all-long-term, then those
// without a dated Lot, ties to the larger value; a row names its next
// Long-term date and status; an expanded row lists its Lots oldest first with
// days left, the share of the Holding period served, the purchase date in the
// browser's time zone, the origin and "Long-term on" or "since"; a date-unknown
// Lot and a too-long Token say why they have no date.
//
// Instants sit at local noon, so each calendar date is the one written in any
// time zone the runner uses, except in the time-zone test, which sets its own.
// Today is 25 Dec 2026; a Lot turns long-term one year and a day after purchase.

const uiStubs = {
  UCard: { template: '<section><slot name="header" /><slot /><slot name="footer" /></section>' },
  UIcon: { inheritAttrs: false, props: ["name"], template: '<i :data-icon="name" />' },
  UButton: { props: ["label", "icon"], template: '<button type="button">{{ label }}</button>' },
  UUser: {
    props: ["name", "description", "avatar"],
    template: "<div><span>{{ name }}</span> <span>{{ description }}</span></div>",
  },
  UBadge: {
    inheritAttrs: false,
    props: ["color", "label", "variant"],
    template: '<span data-testid="badge" :data-color="color">{{ label }}</span>',
  },
  UProgress: {
    props: ["modelValue", "max", "color"],
    template: '<div role="progressbar" :aria-valuenow="modelValue" :data-color="color" />',
  },
  // Keeps the parts of UTable's interface the table uses: `data`, `columns`,
  // `v-model:expanded` keyed by row index, `<column id>-cell` and `expanded`
  // slots with a row that knows whether it is expanded and can toggle.
  UTable: {
    props: ["data", "columns", "expanded"],
    emits: ["update:expanded"],
    methods: {
      row(this: StubTable, original: unknown, index: number) {
        const id = String(index);
        const expanded = this.expanded ?? {};
        return {
          id,
          original,
          getIsExpanded: () => !!expanded[id],
          toggleExpanded: () => this.$emit("update:expanded", { ...expanded, [id]: !expanded[id] }),
        };
      },
    },
    template: `<table><tbody>
      <template v-for="(original, index) in data" :key="index">
        <tr data-testid="token-row">
          <td v-for="column in columns" :key="column.id">
            <slot :name="column.id + '-cell'" :row="row(original, index)" />
          </td>
        </tr>
        <tr v-if="expanded?.[String(index)]" data-testid="token-lots">
          <td><slot name="expanded" :row="row(original, index)" /></td>
        </tr>
      </template>
    </tbody></table>`,
  },
};

interface StubTable {
  expanded?: Record<string, boolean>;
  $emit: (event: "update:expanded", value: Record<string, boolean>) => void;
}

const localNoon = (date: string) => new Date(`${date}T12:00:00`).toISOString();

const dated = (
  purchaseDate: string,
  amount: number,
  value: number,
  origin: DatedLotOrigin = "transfer",
): LotDto => ({ acquiredAt: localNoon(purchaseDate), origin, amount, value });

const undated = (amount: number, value: number): LotDto => ({
  acquiredAt: null,
  origin: "unknown",
  amount,
  value,
});

function base(name: string, network: NetworkId, tokenBalance: number, tokenValue: number) {
  return {
    network,
    tokenAddress: `0x${name.toLowerCase().padStart(40, "0")}`,
    tokenMetadata: { symbol: name.slice(0, 4).toUpperCase(), name, decimals: 18, logo: null },
    tokenPrice: 1,
    tokenBalance,
    tokenValue,
  };
}

function token(name: string, lots: LotDto[], network: NetworkId = "eth-mainnet"): TokenLotsDto {
  const balance = lots.reduce((sum, lot) => sum + lot.amount, 0);
  const value = lots.reduce((sum, lot) => sum + lot.value, 0);
  return { ...base(name, network, balance, value), historyTooLong: false, lots };
}

function tooLongToken(name: string, tokenValue: number): TokenLotsDto {
  return { ...base(name, "arb-mainnet", 10, tokenValue), historyTooLong: true };
}

async function mountTable(tokens: TokenLotsDto[]) {
  return mountSuspended(TokenLotsTable, {
    props: { views: viewTokens(tokens, new Date()) },
    global: { stubs: uiStubs },
  });
}

type Table = Awaited<ReturnType<typeof mountTable>>;

const rows = (wrapper: Table) => wrapper.findAll("[data-testid='token-row']");

function rowOf(wrapper: Table, name: string) {
  const row = rows(wrapper).find(r => r.text().includes(name));
  if (!row) throw new Error(`no row for ${name}`);
  return row;
}

// The first row opens expanded, so a one-Token table shows that Token's Lots.
const lotsText = (wrapper: Table) => wrapper.find("[data-testid='token-lots']").text();

describe("TokenLotsTable", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date", "requestAnimationFrame"] });
    vi.setSystemTime(new Date("2026-12-25T12:00:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("orders upcoming Tokens soonest first, then all-long-term, then undated, ties to the larger value", async () => {
    const wrapper = await mountTable([
      token("Later", [dated("2026-06-01", 1, 50)]),
      token("Soon small", [dated("2026-01-10", 1, 20)]),
      token("Held small", [dated("2024-01-10", 1, 10)]),
      token("Unknown", [undated(1, 300)]),
      token("Held large", [dated("2024-01-10", 1, 500)]),
      tooLongToken("Too long", 40),
      token("Soon large", [dated("2026-01-10", 1, 900)]),
    ]);

    expect(rows(wrapper).map(r => r.find("span").text())).toEqual([
      "Soon large",
      "Soon small",
      "Later",
      "Held large",
      "Held small",
      "Unknown",
      "Too long",
    ]);
  });

  it.each([
    ["an upcoming Lot within 90 days", [dated("2026-01-10", 1, 20)], "17 days left", "warning"],
    ["an upcoming Lot further out", [dated("2026-06-01", 1, 20)], "159 days left", "neutral"],
    ["only long-term Lots", [dated("2024-01-10", 1, 20)], "Long-term", "success"],
    ["no dated Lot", [undated(1, 20)], "Date unknown", "neutral"],
  ])("labels a Token with %s by its status", async (_case, lots, label, color) => {
    const wrapper = await mountTable([token("Coin", lots)]);

    const badge = rowOf(wrapper, "Coin").find("[data-testid='badge']");

    expect(badge.text()).toBe(label);
    expect(badge.attributes("data-color")).toBe(color);
  });

  it("labels a too-long Token as history too long", async () => {
    const wrapper = await mountTable([tooLongToken("Busy", 40)]);

    expect(rowOf(wrapper, "Busy").find("[data-testid='badge']").text()).toBe("History too long");
  });

  it("shows the soonest upcoming Long-term date, else the oldest Lot's, else a dash", async () => {
    const wrapper = await mountTable([
      token("Upcoming", [
        dated("2024-03-01", 1, 5),
        dated("2026-06-01", 1, 5),
        dated("2026-01-10", 1, 5),
      ]),
      token("Held", [dated("2024-03-01", 1, 5), dated("2025-02-10", 1, 5)]),
      token("Unknown", [undated(1, 5)]),
    ]);

    expect(rowOf(wrapper, "Upcoming").text()).toContain("Jan 11, 2027");
    expect(rowOf(wrapper, "Held").text()).toContain("Mar 2, 2025");
    expect(rowOf(wrapper, "Unknown").text()).toContain("–");
  });

  it("lists an expanded Token's Lots oldest first with days left or long-term", async () => {
    const wrapper = await mountTable([
      token("Coin", [dated("2024-03-01", 2, 40), dated("2026-01-10", 0.5, 10)]),
    ]);

    expect(lotsText(wrapper)).toMatch(
      /2\.0000 COIN.*\$40.*Long-term.*0\.500000 COIN.*\$10.*17 days left/s,
    );
  });

  it("shows how much of an upcoming Lot's Holding period is served", async () => {
    const wrapper = await mountTable([token("Coin", [dated("2026-01-10", 1, 10)])]);

    vi.advanceTimersToNextFrame();
    await wrapper.vm.$nextTick();

    expect(wrapper.find("[role='progressbar']").attributes("aria-valuenow")).toBe("95");
  });

  it("names how each Lot arrived", async () => {
    const wrapper = await mountTable([
      token("Coin", [dated("2024-03-01", 2, 40, "bridge"), dated("2026-01-10", 0.5, 10)]),
    ]);

    const text = lotsText(wrapper);

    expect(text).toContain("Mar 1, 2024 · carried across networks");
    expect(text).toContain("Jan 10, 2026 · arrived by transfer");
  });

  it("says since when a Lot is long-term, or on which date it will be", async () => {
    const wrapper = await mountTable([
      token("Coin", [dated("2024-03-01", 2, 40, "bridge"), dated("2026-01-10", 0.5, 10)]),
    ]);

    const text = lotsText(wrapper);

    expect(text).toContain("Long-term since Mar 2, 2025");
    expect(text).toContain("Long-term on Jan 11, 2027");
  });

  it.each([
    ["Europe/Berlin", "Jan 1, 2026", "Jan 2, 2027", "8 days left"],
    ["America/New_York", "Dec 31, 2025", "Jan 1, 2027", "7 days left"],
  ])(
    "reads a Lot bought at 23:30 UTC on 31 Dec 2025 in %s's calendar",
    async (timeZone, purchase, longTerm, daysLeft) => {
      const original = process.env.TZ;
      process.env.TZ = timeZone;
      vi.setSystemTime(new Date("2026-12-25T12:00:00Z"));
      try {
        const lot: LotDto = {
          acquiredAt: "2025-12-31T23:30:00Z",
          origin: "transfer",
          amount: 1,
          value: 10,
        };
        const wrapper = await mountTable([token("Coin", [lot])]);

        const text = lotsText(wrapper);

        expect(text).toContain(`${purchase} · arrived by transfer`);
        expect(text).toContain(`Long-term on ${longTerm}`);
        expect(text).toContain(daysLeft);
      } finally {
        process.env.TZ = original;
      }
    },
  );

  it("says a Lot the transfer history does not explain has no date", async () => {
    const wrapper = await mountTable([token("Coin", [dated("2024-03-01", 2, 40), undated(1, 20)])]);

    const text = lotsText(wrapper);

    expect(text).toContain("Date unknown");
    expect(text).toContain("Not explained by transfer history");
  });

  it("says a too-long Token's Network has more than 10,000 transfers", async () => {
    const wrapper = await mountTable([tooLongToken("Busy", 40)]);

    expect(lotsText(wrapper)).toContain(
      "More than 10,000 transfers on Arbitrum, so lots can’t be worked out.",
    );
  });
});
