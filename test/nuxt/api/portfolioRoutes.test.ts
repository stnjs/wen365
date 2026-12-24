import { describe, it, expect } from "vitest";
import { resolve } from "node:path";
import { setup, fetch, url } from "@nuxt/test-utils/e2e";
import type { PrivateKeyAccount } from "viem/accounts";
import { createSiweMessage } from "viem/siwe";
import { WALLETS } from "./portfolioRoutes.plugin";

// Intent: the approved tracker contract, AC-6, as amended on 2026-12-24 by the
// Lots endpoint fixes contract (AC-1 to AC-5) — GET /api/portfolio/:address/lots
// is bound to the Session, answers per Token of the live Portfolio after the
// dust floor with each Token's balance and value, marks a too-long history,
// fails whole with the upstream error and answers 429 past the per-IP limit;
// the Portfolio and history routes check the Session owner the same way.
// Every case runs through the booted Nitro server: a real sign-in gives the
// Session, and portfolioRoutes.plugin.ts answers Alchemy at the network edge.

await setup({
  server: true,
  nuxtConfig: {
    // Vitest runs from the repository root; this file's own URL is not a file URL here.
    nitro: { plugins: [resolve("test/nuxt/api/portfolioRoutes.plugin.ts")] },
  },
  env: {
    // nuxt-auth-utils seals the Session cookie with this password and answers
    // 500 ("Empty password") before it can answer 401 when none is set.
    NUXT_SESSION_PASSWORD: "throwaway-test-session-password-32+chars",
    NUXT_ALCHEMY_API_KEY: "test-key",
    NUXT_PUBLIC_REOWN_PROJECT_ID: "test-project",
    // Sign-in registers the Wallet without waiting; the plugin refuses that
    // call, as it refuses every host but Alchemy and the one Supabase path
    // the Portfolio and history routes read.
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

const lotsPath = (address: string) => `/api/portfolio/${address}/lots`;

function lots(address: string, cookie?: string): Promise<Response> {
  return fetch(lotsPath(address), { headers: cookie ? { cookie } : {} });
}

describe.each([
  ["Portfolio", (address: string) => `/api/portfolio/${address}`],
  ["Portfolio history", (address: string) => `/api/portfolio/${address}/history`],
  ["Lots", lotsPath],
])("%s route owner check", (_name, path) => {
  const read = (address: string, cookie?: string) =>
    fetch(path(address), { headers: cookie ? { cookie } : {} });

  it("answers 401 without a Session, even for a malformed Address", async () => {
    expect((await read(WALLETS.mixed.address)).status).toBe(401);
    expect((await read("0x123")).status).toBe(401);
  });

  it("answers 401 to a Session cookie the server cannot read", async () => {
    expect((await read(WALLETS.mixed.address, "nuxt-session=not-a-sealed-session")).status).toBe(
      401,
    );
  });

  it("answers 400 for a malformed Address", async () => {
    const cookie = await signIn(WALLETS.mixed);

    expect((await read("0x123", cookie)).status).toBe(400);
  });

  it("answers 403 when the Session's Address differs from the path", async () => {
    const cookie = await signIn(WALLETS.mixed);

    // On the Lots route the failing Wallet's read would answer 502, so a 403 also shows nothing is read first.
    expect((await read(WALLETS.failing.address, cookie)).status).toBe(403);
  });

  it("answers 200 to the owner in lower or checksummed casing", async () => {
    const cookie = await signIn(WALLETS.mixed);

    expect((await read(WALLETS.mixed.address.toLowerCase(), cookie)).status).toBe(200);
    expect((await read(WALLETS.mixed.address, cookie)).status).toBe(200);
  });
});

describe("GET /api/portfolio/:address/lots", () => {
  it("answers Lots per Portfolio Token, leaving out dust", async () => {
    const cookie = await signIn(WALLETS.mixed);

    const res = await lots(WALLETS.mixed.address.toLowerCase(), cookie);
    const answer = (await res.json()) as LotsDto;

    expect(res.status).toBe(200);
    expect(
      answer.tokens.map(t => [
        t.network,
        t.tokenMetadata.symbol,
        t.historyTooLong,
        t.lots?.map(l => [l.acquiredAt, l.amount, l.value, l.origin]),
      ]),
    ).toEqual([
      ["eth-mainnet", "ETH", false, [["2024-01-01T00:00:00.000Z", 1, 2000, "transfer"]]],
      ["base-mainnet", "ETH", false, [[null, 1, 2000, "unknown"]]],
    ]);
  });

  it("gives each Token the balance and value the Portfolio route gives it", async () => {
    const cookie = await signIn(WALLETS.mixed);

    const answer = (await (await lots(WALLETS.mixed.address, cookie)).json()) as LotsDto;
    const portfolio = (await (
      await fetch(`/api/portfolio/${WALLETS.mixed.address}`, { headers: { cookie } })
    ).json()) as PortfolioDto;

    expect(answer.tokens.map(t => [t.network, t.tokenBalance, t.tokenValue])).toEqual(
      portfolio.tokens.map(t => [t.network, t.tokenBalance, t.tokenValue]),
    );
  });

  it("marks a Token's history too long, with no Lots, when its Network needs more than 10 pages", async () => {
    const cookie = await signIn(WALLETS.tooLong);

    const res = await lots(WALLETS.tooLong.address, cookie);
    const answer = (await res.json()) as LotsDto;

    expect(res.status).toBe(200);
    const tooLong = answer.tokens.find(t => t.network === "base-mainnet");
    expect(tooLong).toMatchObject({ historyTooLong: true, tokenBalance: 1, tokenValue: 2000 });
    expect(tooLong).not.toHaveProperty("lots");
  });

  it("fails the whole request with 502 when one Network's transfers cannot be read", async () => {
    const cookie = await signIn(WALLETS.failing);

    const res = await lots(WALLETS.failing.address, cookie);

    expect(res.status).toBe(502);
    expect(await res.json()).not.toHaveProperty("tokens");
  });

  it("keeps Alchemy's own rate limit at 503, apart from the per-IP limit's 429", async () => {
    const cookie = await signIn(WALLETS.throttled);

    const res = await lots(WALLETS.throttled.address, cookie);

    expect(res.status).toBe(503);
    expect(res.headers.get("retry-after")).toBeNull();
  }, 15_000);

  it("answers 404 JSON at the old holdings path", async () => {
    const cookie = await signIn(WALLETS.mixed);

    const res = await fetch(`/api/holdings/${WALLETS.mixed.address}`, { headers: { cookie } });

    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toContain("application/json");
    expect(await res.json()).toMatchObject({ statusMessage: "Not found" });
  });

  it("answers 404 at any API path no route owns", async () => {
    expect((await fetch("/api/no-such-route")).status).toBe(404);
  });

  it("answers 429 with a Retry-After to the 11th read in a minute from one IP address", async () => {
    const cookie = await signIn(WALLETS.mixed);
    const read = () =>
      fetch(lotsPath(WALLETS.mixed.address), {
        headers: { cookie, "x-forwarded-for": "203.0.113.7" },
      });

    const statuses: number[] = [];
    for (let i = 0; i < 10; i++) statuses.push((await read()).status);
    const refused = await read();

    expect(statuses).toEqual(Array(10).fill(200));
    expect(refused.status).toBe(429);
    const retryAfter = Number(refused.headers.get("retry-after"));
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(60);
    expect(await refused.json()).toMatchObject({
      statusMessage: "Too many requests",
      data: { hint: "try again shortly" },
    });
  });

  it("keeps serving another IP address after one is refused", async () => {
    const cookie = await signIn(WALLETS.mixed);
    const read = (ip: string) =>
      fetch(lotsPath(WALLETS.mixed.address), {
        headers: { cookie, "x-forwarded-for": ip },
      });
    for (let i = 0; i < 10; i++) await read("198.51.100.9");

    const refused = await read("198.51.100.9");
    const other = await read("192.0.2.77");

    expect(refused.status).toBe(429);
    expect(other.status).toBe(200);
  });

  it("leaves the allowance untouched by reads refused with 401, 403 or 400", async () => {
    const cookie = await signIn(WALLETS.mixed);
    const read = (address: string, withSession = true) =>
      fetch(lotsPath(address), {
        headers: { ...(withSession ? { cookie } : {}), "x-forwarded-for": "192.0.2.55" },
      });

    for (let i = 0; i < 12; i++) await read(WALLETS.mixed.address, false);
    for (let i = 0; i < 12; i++) await read(WALLETS.failing.address);
    for (let i = 0; i < 12; i++) await read("0x123");
    const res = await read(WALLETS.mixed.address);

    expect(res.status).toBe(200);
  });
});
