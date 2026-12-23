import { describe, it, expect } from "vitest";
import { resolve } from "node:path";
import { setup, fetch, url } from "@nuxt/test-utils/e2e";
import type { PrivateKeyAccount } from "viem/accounts";
import { createSiweMessage } from "viem/siwe";
import { WALLETS } from "./holdingsAlchemy.plugin";

// Intent: the approved tracker contract, AC-6 — GET /api/holdings/:address is
// bound to the Session, answers per Token of the live Portfolio after the dust
// floor, marks a too-long history, and fails whole with the upstream error.
// Every case runs through the booted Nitro server: a real sign-in gives the
// Session, and holdingsAlchemy.plugin.ts answers Alchemy at the network edge.

await setup({
  server: true,
  nuxtConfig: {
    // Vitest runs from the repository root; this file's own URL is not a file URL here.
    nitro: { plugins: [resolve("test/nuxt/api/holdingsAlchemy.plugin.ts")] },
  },
  env: {
    // nuxt-auth-utils seals the Session cookie with this password and answers
    // 500 ("Empty password") before it can answer 401 when none is set.
    NUXT_SESSION_PASSWORD: "throwaway-test-session-password-32+chars",
    NUXT_ALCHEMY_API_KEY: "test-key",
    NUXT_PUBLIC_REOWN_PROJECT_ID: "test-project",
    // Sign-in registers the Wallet without waiting; the plugin refuses that
    // call, as it refuses every host but Alchemy.
    NUXT_PUBLIC_SUPABASE_URL: "http://supabase.test",
    NUXT_PUBLIC_SUPABASE_KEY: "test-anon-key",
    NUXT_SUPABASE_SECRET_KEY: "test-secret-key",
    // The server reads this at start; a developer's own value must not change the cases.
    SUPPORTED_NETWORKS: "eth-mainnet,base-mainnet,arb-mainnet",
  },
});

function sessionCookie(res: Response): string {
  return res.headers
    .getSetCookie()
    .map(line => line.split(";")[0])
    .join("; ");
}

async function signIn(account: PrivateKeyAccount): Promise<string> {
  const nonceRes = await fetch("/api/auth/nonce");
  const server = new URL(url("/"));
  const message = createSiweMessage({
    address: account.address,
    chainId: 1,
    domain: server.host,
    nonce: await nonceRes.text(),
    uri: server.origin,
    version: "1",
    issuedAt: new Date(),
  });
  const res = await fetch("/api/auth/verify", {
    method: "POST",
    headers: { "content-type": "application/json", cookie: sessionCookie(nonceRes) },
    body: JSON.stringify({ message, signature: await account.signMessage({ message }) }),
  });
  expect(res.status).toBe(200);
  return sessionCookie(res);
}

function holdings(address: string, cookie?: string): Promise<Response> {
  return fetch(`/api/holdings/${address}`, { headers: cookie ? { cookie } : {} });
}

describe("GET /api/holdings/:address", () => {
  it("answers 401 without a Session", async () => {
    const res = await holdings(WALLETS.mixed.address);

    expect(res.status).toBe(401);
  });

  it("answers 403 when the Session's Address differs from the path", async () => {
    const cookie = await signIn(WALLETS.mixed);

    // The failing Wallet's read answers 502, so a 403 also shows the Lots are not read first.
    const res = await holdings(WALLETS.failing.address, cookie);

    expect(res.status).toBe(403);
  });

  it("answers 400 for a malformed Address", async () => {
    const cookie = await signIn(WALLETS.mixed);

    const res = await holdings("0x123", cookie);

    expect(res.status).toBe(400);
  });

  it("answers Lots per Portfolio Token, leaving out dust", async () => {
    const cookie = await signIn(WALLETS.mixed);

    const res = await holdings(WALLETS.mixed.address.toLowerCase(), cookie);
    const lots = (await res.json()) as LotsDto;

    expect(res.status).toBe(200);
    expect(
      lots.tokens.map(t => [
        t.network,
        t.tokenMetadata.symbol,
        t.historyTooLong,
        t.lots.map(l => [l.acquiredAt, l.amount, l.value, l.origin]),
      ]),
    ).toEqual([
      ["eth-mainnet", "ETH", false, [["2024-01-01T00:00:00.000Z", 1, 2000, "transfer"]]],
      ["base-mainnet", "ETH", false, [[null, 1, 2000, "unknown"]]],
    ]);
  });

  it("marks a Token's history too long when its Network needs more than 10 pages", async () => {
    const cookie = await signIn(WALLETS.tooLong);

    const res = await holdings(WALLETS.tooLong.address, cookie);
    const lots = (await res.json()) as LotsDto;

    expect(res.status).toBe(200);
    expect(lots.tokens.find(t => t.network === "base-mainnet")).toMatchObject({
      historyTooLong: true,
      lots: [],
    });
  });

  it("fails the whole request with 502 when one Network's transfers cannot be read", async () => {
    const cookie = await signIn(WALLETS.failing);

    const res = await holdings(WALLETS.failing.address, cookie);

    expect(res.status).toBe(502);
    expect(await res.json()).not.toHaveProperty("tokens");
  });

  it("answers 503 with a Retry-After to the 11th read in a minute from one IP address", async () => {
    const cookie = await signIn(WALLETS.mixed);
    const read = () =>
      fetch(`/api/holdings/${WALLETS.mixed.address}`, {
        headers: { cookie, "x-forwarded-for": "203.0.113.7" },
      });

    const statuses: number[] = [];
    for (let i = 0; i < 10; i++) statuses.push((await read()).status);
    const refused = await read();

    expect(statuses).toEqual(Array(10).fill(200));
    expect(refused.status).toBe(503);
    expect(Number(refused.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(await refused.json()).toMatchObject({ data: { hint: "try again shortly" } });
  });

  it("keeps serving another IP address after one is refused", async () => {
    const cookie = await signIn(WALLETS.mixed);
    const read = (ip: string) =>
      fetch(`/api/holdings/${WALLETS.mixed.address}`, {
        headers: { cookie, "x-forwarded-for": ip },
      });
    for (let i = 0; i < 10; i++) await read("198.51.100.9");

    const refused = await read("198.51.100.9");
    const other = await read("192.0.2.77");

    expect(refused.status).toBe(503);
    expect(other.status).toBe(200);
  });

  it("leaves the allowance untouched by reads refused with 403 or 400", async () => {
    const cookie = await signIn(WALLETS.mixed);
    const read = (address: string) =>
      fetch(`/api/holdings/${address}`, {
        headers: { cookie, "x-forwarded-for": "192.0.2.55" },
      });

    for (let i = 0; i < 12; i++) await read(WALLETS.failing.address);
    for (let i = 0; i < 12; i++) await read("0x123");
    const res = await read(WALLETS.mixed.address);

    expect(res.status).toBe(200);
  });
});
