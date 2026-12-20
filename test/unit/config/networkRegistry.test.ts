import { describe, it, expect } from "vitest";
import { NETWORKS } from "#shared/config/networks";

describe("network registry provider slugs", () => {
  it("names every Network for Alchemy exactly as before the Data provider map existed", () => {
    expect(NETWORKS.map(n => n.providerSlugs.alchemy)).toEqual([
      "eth-mainnet",
      "base-mainnet",
      "arb-mainnet",
      "opt-mainnet",
      "matic-mainnet",
    ]);
  });

  it("keeps alchemySlug equal to the Alchemy provider slug", () => {
    for (const n of NETWORKS) expect(n.alchemySlug).toBe(n.providerSlugs.alchemy);
  });
});
