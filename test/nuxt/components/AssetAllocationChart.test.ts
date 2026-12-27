import { describe, it, expect, vi } from "vitest";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import { defineComponent, h, inject, provide } from "vue";
import AssetAllocationChart from "~/components/AssetAllocationChart.vue";

// Bug: a segment picked before a failed load kept showing its Token's value and
// share beside the dashboard's message that no values are shown.

// Unovis draws its segments from sizes the test DOM does not measure, so each
// chart item becomes a button that calls the chart's own segment click handler.
vi.mock("@unovis/vue", async () => {
  const { Donut } = await import("@unovis/ts");
  const items = Symbol("chart items");
  type ClickHandler = (d: { data: unknown }, event: MouseEvent, i: number, el: []) => void;
  return {
    VisSingleContainer: defineComponent({
      props: { data: { type: Array, default: () => [] } },
      setup(props, { slots }) {
        provide(items, () => props.data);
        return () => h("div", slots.default?.());
      },
    }),
    VisDonut: defineComponent({
      props: { events: { type: Object, required: true } },
      setup(props) {
        const data = inject<() => unknown[]>(items, () => []);
        const click = (): ClickHandler => props.events[Donut.selectors.segment].click;
        return () =>
          h(
            "div",
            data().map((item, i) =>
              h("button", {
                "data-segment": i,
                onClick: (e: MouseEvent) => click()({ data: item }, e, i, []),
              }),
            ),
          );
      },
    }),
    VisTooltip: defineComponent({ render: () => null }),
  };
});

const ETH: TokenDto = {
  network: "eth-mainnet",
  tokenAddress: "0x0000000000000000000000000000000000000001",
  tokenBalance: 2.1,
  tokenMetadata: { symbol: "ETH", decimals: 18, name: "Ethereum", logo: null },
  tokenPrice: 3252.59,
  tokenValue: 6830.44,
  percentage: 72.42,
};

describe("AssetAllocationChart", () => {
  it("shows no figures of a selected Token once the Portfolio goes missing", async () => {
    const wrapper = await mountSuspended(AssetAllocationChart, {
      props: { data: [ETH], totalValue: 9432.5 },
    });
    await wrapper.find("[data-segment='0']").trigger("click");
    expect(wrapper.text()).toContain("$6,830.44");

    await wrapper.setProps({ data: [], totalValue: undefined });

    expect(wrapper.text()).not.toContain("ETH");
    expect(wrapper.text()).not.toContain("$6,830.44");
  });
});
