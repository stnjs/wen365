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
  it("returns a balance source when dataProvider is unset", () => {
    const providers = providersFromEvent(withConfig({ alchemyApiKey: "key" }));
    expect(typeof providers.balances.listTokens).toBe("function");
  });

  it("returns a balance source when dataProvider is alchemy", () => {
    const providers = providersFromEvent(
      withConfig({ dataProvider: "alchemy", alchemyApiKey: "key" }),
    );
    expect(typeof providers.balances.listTokens).toBe("function");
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
