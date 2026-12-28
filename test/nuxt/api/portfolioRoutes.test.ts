import { describe, it, expect } from "vitest";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { resolve } from "node:path";
import { createEvent, sealSession, unsealSession } from "h3";
import { setup, fetch, url } from "@nuxt/test-utils/e2e";
import type { Address, Hex } from "viem";
import type { PrivateKeyAccount } from "viem/accounts";
import { arbitrum, base, baseSepolia, mainnet, optimism, polygon } from "viem/chains";
import { createSiweMessage } from "viem/siwe";
import { UNREACHABLE_NONCE, UNRECORDABLE_NONCE, WALLETS } from "./portfolioRoutes.plugin";
import { contractWalletOn, delegatedWalletOn } from "./walletConnectRpc";

// Intent: the approved tracker contract, AC-6, as amended on 2026-12-24 by the
// Lots endpoint fixes contract (AC-1 to AC-5) — GET /api/portfolio/:address/lots
// is bound to the Session, answers per Token of the live Portfolio after the
// dust floor with each Token's balance and value, marks a too-long history,
// fails whole with the upstream error and answers 429 past the per-IP limit;
// the Portfolio and history routes check the Session owner the same way.
// The Session lifetime contract of 2026-12-26 adds that a Session older than
// seven days, counted from its sign-in, reads as no Session on these routes.
// The single-use sign-in nonce contract of 2026-12-26 adds that a signed
// message and the cookie that carried its nonce sign in once.
// The sign-in fix of 2026-12-28 adds that a smart contract wallet signs in when
// its contract accepts its signature on the supported chain the message names,
// and that the check asks no other host and tells an outage from a refusal.
// Every case runs through the booted Nitro server: a real sign-in gives the
// Session, and portfolioRoutes.plugin.ts answers Alchemy at the network edge.

const SESSION_PASSWORD = "throwaway-test-session-password-32+chars";
const SESSION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

await setup({
  server: true,
  nuxtConfig: {
    // Vitest runs from the repository root; this file's own URL is not a file URL here.
    nitro: { plugins: [resolve("test/nuxt/api/portfolioRoutes.plugin.ts")] },
  },
  env: {
    // nuxt-auth-utils seals the Session cookie with this password and answers
    // 500 ("Empty password") before it can answer 401 when none is set.
    NUXT_SESSION_PASSWORD: SESSION_PASSWORD,
    NUXT_ALCHEMY_API_KEY: "test-key",
    NUXT_PUBLIC_REOWN_PROJECT_ID: "test-project",
    // Sign-in registers the Wallet without waiting; the plugin refuses that
    // call, as it refuses every host but Alchemy, WalletConnect's RPC and two
    // Supabase paths: the wallets read of the Portfolio and history routes, and
    // spend_nonce.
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

const SESSION_CONFIG = { name: "nuxt-session", password: SESSION_PASSWORD };

function emptyEvent() {
  const req = new IncomingMessage(new Socket());
  return createEvent(req, new ServerResponse(req));
}

/**
 * A Session cookie sealed the way the server sealed one before Sessions had a
 * lifetime, with no expiry of its own, for a Session begun `beganAgoMs` ago.
 */
async function sealedSession(beganAgoMs: number, data: Record<string, unknown>): Promise<string> {
  const event = emptyEvent();
  event.context.sessions = {
    [SESSION_CONFIG.name]: { id: crypto.randomUUID(), createdAt: Date.now() - beganAgoMs, data },
  };
  return `${SESSION_CONFIG.name}=${await sealSession(event, SESSION_CONFIG)}`;
}

function sessionSetCookie(res: Response): string | undefined {
  return res.headers
    .getSetCookie()
    .filter(line => line.startsWith(`${SESSION_CONFIG.name}=`))
    .at(-1);
}

const signedInAs = (account: PrivateKeyAccount) => ({
  user: { address: account.address, chainId: 1 },
});

interface Signer {
  address: Address;
  signMessage(parameters: { message: string }): Promise<Hex>;
}

interface SignedPair {
  nonceCookie: string;
  /** The signed sign-in message and its signature, as `/api/auth/verify` takes them. */
  body: string;
}

async function signedBody(account: Signer, nonce: string, chainId = 1): Promise<string> {
  const server = new URL(url("/"));
  const message = createSiweMessage({
    address: account.address,
    chainId,
    domain: server.host,
    nonce,
    uri: server.origin,
    version: "1",
    issuedAt: new Date(),
  });
  return JSON.stringify({ message, signature: await account.signMessage({ message }) });
}

async function signedPair(account: Signer, cookie?: string, chainId?: number): Promise<SignedPair> {
  const nonceRes = await fetch("/api/auth/nonce", { headers: cookie ? { cookie } : {} });
  return {
    nonceCookie: sessionCookie(nonceRes),
    body: await signedBody(account, await nonceRes.text(), chainId),
  };
}

function verify(body: string, cookie: string): Promise<Response> {
  return fetch("/api/auth/verify", {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body,
  });
}

async function signInResponse(account: PrivateKeyAccount, cookie?: string): Promise<Response> {
  const { nonceCookie, body } = await signedPair(account, cookie);
  return verify(body, nonceCookie);
}

async function signIn(account: PrivateKeyAccount): Promise<string> {
  const res = await signInResponse(account);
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

  it("answers 401 to the path Wallet's Session signed in seven days and a minute ago", async () => {
    const cookie = await sealedSession(SESSION_LIFETIME_MS + MINUTE_MS, signedInAs(WALLETS.mixed));

    expect((await read(WALLETS.mixed.address, cookie)).status).toBe(401);
  });

  it("answers 200 to the path Wallet's Session signed in a minute short of seven days ago", async () => {
    const cookie = await sealedSession(SESSION_LIFETIME_MS - MINUTE_MS, signedInAs(WALLETS.mixed));

    expect((await read(WALLETS.mixed.address, cookie)).status).toBe(200);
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

describe("Session lifetime", () => {
  it("starts the seven days at a sign-in made on a visitor's earlier cookie", async () => {
    const earlier = await sealedSession(SESSION_LIFETIME_MS - 60 * MINUTE_MS, {});
    const signedInAt = Date.now();

    const res = await signInResponse(WALLETS.mixed, earlier);
    const answeredAt = Date.now();

    expect(res.status).toBe(200);
    const setCookie = sessionSetCookie(res) ?? "";
    const sealed = setCookie.slice(SESSION_CONFIG.name.length + 1).split(";")[0] ?? "";
    const session = await unsealSession(emptyEvent(), SESSION_CONFIG, sealed);
    expect(session.createdAt).toBeGreaterThanOrEqual(signedInAt);
    // A cookie's Expires holds whole seconds.
    const expires = Date.parse(setCookie.match(/expires=([^;]+)/i)?.[1] ?? "");
    expect(expires).toBeGreaterThanOrEqual(signedInAt + SESSION_LIFETIME_MS - 1000);
    expect(expires).toBeLessThanOrEqual(answeredAt + SESSION_LIFETIME_MS);
  });

  it("answers an expired Session at /api/auth/session as it answers no Session", async () => {
    const expired = await sealedSession(SESSION_LIFETIME_MS + MINUTE_MS, signedInAs(WALLETS.mixed));

    const withExpired = await fetch("/api/auth/session", { headers: { cookie: expired } });
    const withNone = await fetch("/api/auth/session");

    expect([withExpired.status, await withExpired.text()]).toEqual([
      withNone.status,
      await withNone.text(),
    ]);
  });

  it("replaces an expired Session with a sign-in made while the browser holds it", async () => {
    const expired = await sealedSession(SESSION_LIFETIME_MS + MINUTE_MS, signedInAs(WALLETS.mixed));

    const res = await signInResponse(WALLETS.mixed, expired);
    const cookie = sessionCookie(res);

    expect(res.status).toBe(200);
    expect(
      (await fetch(`/api/portfolio/${WALLETS.mixed.address}`, { headers: { cookie } })).status,
    ).toBe(200);
  });
});

describe("Sign-in nonce", () => {
  const portfolio = (cookie: string) =>
    fetch(`/api/portfolio/${WALLETS.mixed.address}`, { headers: { cookie } });

  it("refuses a second verify of the signed message with the cookie that carried its nonce", async () => {
    const { nonceCookie, body } = await signedPair(WALLETS.mixed);
    expect((await verify(body, nonceCookie)).status).toBe(200);

    const replay = await verify(body, nonceCookie);

    expect(replay.status).toBe(400);
    expect((await portfolio(sessionCookie(replay))).status).toBe(401);
  });

  it("refuses a second verify of the signed message with the cookie its sign-in gave", async () => {
    const { nonceCookie, body } = await signedPair(WALLETS.mixed);
    const first = await verify(body, nonceCookie);
    expect(first.status).toBe(200);

    const replay = await verify(body, sessionCookie(first));

    expect(replay.status).toBe(400);
    expect((await portfolio(sessionCookie(replay))).status).toBe(401);
  });

  it("signs in once when the same pair is verified twice at the same time", async () => {
    const { nonceCookie, body } = await signedPair(WALLETS.mixed);

    const answers = await Promise.all([verify(body, nonceCookie), verify(body, nonceCookie)]);

    expect(answers.map(res => res.status).sort()).toEqual([200, 400]);
  });

  it("signs in again with a new nonce asked for with the signed-in cookie", async () => {
    const cookie = await signIn(WALLETS.mixed);

    const again = await signInResponse(WALLETS.mixed, cookie);

    expect(again.status).toBe(200);
    expect((await portfolio(sessionCookie(again))).status).toBe(200);
  });

  it.each([
    ["gets an error from Supabase", UNRECORDABLE_NONCE],
    ["cannot reach Supabase", UNREACHABLE_NONCE],
  ])("refuses a sign-in with 502 when the call recording its nonce %s", async (_, nonce) => {
    const nonceCookie = await sealedSession(0, {
      nonce,
      nonceExpiresAt: Date.now() + 5 * MINUTE_MS,
    });

    const res = await verify(await signedBody(WALLETS.mixed, nonce), nonceCookie);

    expect(res.status).toBe(502);
    expect((await portfolio(sessionCookie(res))).status).toBe(401);
  });

  it("refuses a nonce cookie with no expiry as an expired one", async () => {
    const nonce = crypto.randomUUID().replaceAll("-", "");
    const nonceCookie = await sealedSession(0, { nonce });

    const res = await verify(await signedBody(WALLETS.mixed, nonce), nonceCookie);

    expect(res.status).toBe(400);
    expect((await portfolio(sessionCookie(res))).status).toBe(401);
  });
});

describe("Smart contract wallet sign-in", () => {
  const session = async (res: Response) =>
    (await fetch("/api/auth/session", { headers: { cookie: sessionCookie(res) } })).text();

  it("gives a Session on Base when the contract accepts the signature", async () => {
    const wallet = await contractWalletOn(base);
    const { nonceCookie, body } = await signedPair(wallet, undefined, base.id);

    const res = await verify(body, nonceCookie);

    expect(res.status).toBe(200);
    expect(JSON.parse(await session(res))).toEqual({ address: wallet.address, chainId: base.id });
  });

  it("refuses with 401 a signature the contract gave for another message", async () => {
    const wallet = await contractWalletOn(base);
    const signer: Signer = {
      address: wallet.address,
      signMessage: () => wallet.signMessage({ message: "another message" }),
    };
    const { nonceCookie, body } = await signedPair(signer, undefined, base.id);

    const res = await verify(body, nonceCookie);

    expect(res.status).toBe(401);
    expect(await session(res)).not.toContain(wallet.address);
  });

  it("refuses with 400 a signature its contract accepts on a test chain", async () => {
    const wallet = await contractWalletOn(baseSepolia);
    const { nonceCookie, body } = await signedPair(wallet, undefined, baseSepolia.id);

    const res = await verify(body, nonceCookie);

    expect(res.status).toBe(400);
    expect(await session(res)).not.toContain(wallet.address);
  });

  it("refuses with 401 a signature its contract accepts only once the server asks a URL it names", async () => {
    const wallet = delegatedWalletOn(base);
    const { nonceCookie, body } = await signedPair(wallet, undefined, base.id);

    const res = await verify(body, nonceCookie);

    expect(res.status).toBe(401);
    expect(await session(res)).not.toContain(wallet.address);
  });

  it("gives a Session to an ordinary wallet running a contract that is not on chain yet", async () => {
    const wallet = delegatedWalletOn(mainnet);
    const { nonceCookie, body } = await signedPair(wallet, undefined, mainnet.id);

    const res = await verify(body, nonceCookie);

    expect(res.status).toBe(200);
    expect(await session(res)).toContain(wallet.address);
  });

  it.each([
    [502, "is down", optimism, contractWalletOn],
    [502, "is down and viem throws instead of answering", optimism, delegatedWalletOn],
    [502, "reports an error of its own with HTTP 200", polygon, contractWalletOn],
    [503, "limits our requests", arbitrum, contractWalletOn],
  ])("answers %i when the RPC %s", async (status, _, chain, walletOn) => {
    const wallet = await walletOn(chain);
    const { nonceCookie, body } = await signedPair(wallet, undefined, chain.id);

    const res = await verify(body, nonceCookie);

    expect(res.status).toBe(status);
    expect(await session(res)).not.toContain(wallet.address);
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
