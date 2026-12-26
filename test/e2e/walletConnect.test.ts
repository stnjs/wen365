import { describe, it, expect } from "vitest";
import { setup, createPage, url } from "@nuxt/test-utils/e2e";

// Bug: only production builds lacked the global Buffer, so every WalletConnect
// wallet showed "Buffer is not defined" instead of its QR code.

await setup({
  browser: true,
  browserOptions: { type: "chromium", launch: { channel: "chrome" } },
  env: {
    NUXT_SESSION_PASSWORD: "throwaway-test-session-password-32+chars",
    NUXT_PUBLIC_REOWN_PROJECT_ID: "test-project",
    NUXT_PUBLIC_SUPABASE_URL: "http://supabase.test",
    NUXT_PUBLIC_SUPABASE_KEY: "test-anon-key",
    NUXT_SUPABASE_SECRET_KEY: "test-secret-key",
  },
});

describe("WalletConnect in the production build", () => {
  it("finds the global Buffer its sign-in encodes with", async () => {
    const page = await createPage();
    const app = url("/");
    await page.route(
      request => !request.href.startsWith(app),
      route => route.abort(),
    );
    await page.goto(app, { waitUntil: "hydration" });

    const encoded = await page.evaluate(
      () => globalThis.Buffer?.from("wen365").toString("base64") ?? null,
    );

    expect(encoded).toBe("d2VuMzY1");
  });
});
