import { describe, it, expect } from "vitest";
import { setup, createPage, url } from "@nuxt/test-utils/e2e";

// Intent: in a production build, WalletConnect, Trust Wallet and every other
// wallet that connects over WalletConnect showed a "Buffer is not defined" toast
// instead of their QR code. WalletConnect's sign-in encodes its ReCap with
// Buffer.from(...).toString("base64") on the global Buffer, which only a
// production build was missing, so this case builds the app and runs it in Chrome.

await setup({
  browser: true,
  // playwright-core downloads no browser; this drives the installed Google Chrome.
  browserOptions: { type: "chromium", launch: { channel: "chrome" } },
  env: {
    NUXT_SESSION_PASSWORD: "throwaway-test-session-password-32+chars",
    NUXT_PUBLIC_REOWN_PROJECT_ID: "test-project",
    // The Supabase module refuses to start the app without these.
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
