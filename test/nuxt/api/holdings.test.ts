import { describe, it, expect } from "vitest";
import { setup, fetch } from "@nuxt/test-utils/e2e";

// Intent: the approved tracker contract, AC-6 — GET /api/holdings/:address
// answers 401 without a Session, through the booted Nitro server. The cases
// that need a Session or Alchemy answers live in test/unit/api/holdings.route.test.ts.

await setup({
  server: true,
  // nuxt-auth-utils reads the Session cookie with this password and answers
  // 500 ("Empty password") before it can answer 401 when none is set.
  env: { NUXT_SESSION_PASSWORD: "throwaway-test-session-password-32+chars" },
});

describe("GET /api/holdings/:address", () => {
  it("answers 401 without a Session", async () => {
    const res = await fetch("/api/holdings/0x00000000000000000000000000000000000000aa");

    expect(res.status).toBe(401);
  });
});
