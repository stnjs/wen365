import { describe, it, expect } from "vitest";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import HoldingPeriodBar from "~/components/holdingPeriod/HoldingPeriodBar.vue";

// Bug fixed: the bar's segments had no accessible name, because the status name
// sat only in the visible list below them.
describe("HoldingPeriodBar", () => {
  it("names each segment by its status for screen readers", async () => {
    const wrapper = await mountSuspended(HoldingPeriodBar, {
      props: { sums: { longTerm: 1000, soon: 200, later: 30, undated: 50_004 } },
    });

    const segments = wrapper.findAll("[role='progressbar']");

    expect(segments.map(segment => segment.attributes("aria-label"))).toEqual([
      "Long-term now",
      "Within 90 days",
      "Later",
      "No date",
    ]);
  });
});
