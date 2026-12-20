import { describe, it, expect, vi, afterEach } from "vitest";
import type { H3Event } from "h3";
import { providersFromEvent } from "@server/providers";
import { DomainError } from "@server/errors";

// useRuntimeConfig is a Nitro auto-import; the unit project has no Nitro, so
// the stub stands in for the runtime-config boundary.
function withConfig(config: Record<string, unknown>) {
  vi.stubGlobal("useRuntimeConfig", () => config);
  return {} as H3Event;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("providersFromEvent", () => {
  it.each([
    ["unset", { alchemyApiKey: "secret-key" }],
    ["alchemy", { dataProvider: "alchemy", alchemyApiKey: "secret-key" }],
  ])("returns the Alchemy-backed source when dataProvider is %s", async (_label, config) => {
    const fetchMock = vi.fn().mockResolvedValue({ data: { tokens: [], pageKey: null } });
    vi.stubGlobal("$fetch", fetchMock);

    await providersFromEvent(withConfig(config)).balances.listTokens(
      "0x0000000000000000000000000000000000000001",
    );

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "https://api.g.alchemy.com/data/v1/secret-key/assets/tokens/by-address",
    );
  });

  it("returns an Alchemy-backed transfer source beside the balance source", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue({ jsonrpc: "2.0", id: 1, result: { transfers: [] } });
    vi.stubGlobal("$fetch", fetchMock);

    await providersFromEvent(withConfig({ alchemyApiKey: "secret-key" })).transfers.listTransfers(
      "0x0000000000000000000000000000000000000001",
      [],
    );

    expect(fetchMock.mock.calls[0]?.[0]).toBe("https://eth-mainnet.g.alchemy.com/v2/secret-key");
  });

  it("throws an internal error for an unknown dataProvider", () => {
    const event = withConfig({ dataProvider: "zerion", alchemyApiKey: "key" });
    expect(() => providersFromEvent(event)).toThrow(expect.objectContaining({ kind: "internal" }));
  });

  it("throws an internal error when alchemy is chosen and its key is missing", () => {
    const event = withConfig({ dataProvider: "alchemy" });
    try {
      providersFromEvent(event);
      expect.unreachable();
    } catch (err) {
      expect(DomainError.is(err) && err.kind).toBe("internal");
    }
  });
});
