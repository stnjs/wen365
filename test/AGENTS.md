# test/ — Testing philosophy and practice

Guidance for everything under `test/`. Root rules in [`../AGENTS.md`](../AGENTS.md) still apply.

This document is opinionated. It encodes what makes a _good_ test in Wen365, not just what makes a test pass. Read it before adding or editing tests. The reviewer checklist at the bottom is the gate every test must pass before merging.

## TL;DR

- Test **observable behavior**, not internal structure.
- Mock at the **process boundary** (network, DB, browser APIs); never mock things inside our own code.
- Every test must justify its existence by naming a **concrete bug** it catches.
- One concept per test, behavior-named (no "should"), max two `describe` levels.
- **No coverage targets, zero tolerance for flakes.**
- Use the [reviewer checklist](#reviewer-checklist) before committing any new test.

---

## 1. The root principle: behavior over implementation

A test passes if and only if the **observable behavior** the user (human or upstream caller) cares about is correct. It does not care how the code is structured internally.

The test of a test:

> _"If I rewrite the implementation completely — different functions, different file layout, different intermediate variables — but the inputs and observable outputs stay the same, does the test still pass?"_
>
> If yes → good test. If no → it's coupled to implementation and will create churn on every refactor.

**Narrow exceptions.** Assertions on a thing that _is_ the external contract are allowed:

- Asserting `$fetch` was called with a specific URL — the URL is the contract with the server.
- Asserting an emitted event payload — the event is part of the component's public API.
- Asserting a route param parsing — the URL is the contract with the browser.

The test for "is this an exception": _would changing the assertion break a real consumer that lives outside this codebase (server, browser, screen reader, another service)?_ If yes, it's a contract. If only an internal Wen365 caller would notice, it's implementation.

---

## 2. Where to mock — the seam principle

> **Mock at the boundary of code you don't own. Do not mock things inside your own house.**

"Code you don't own" lives behind a process, network, disk, or environmental boundary. Inside Wen365 — `app/`, `server/`, `shared/` — is yours. Don't mock yours.

**Process boundaries in this codebase:**

- HTTP via `$fetch` (the client → server boundary)
- Alchemy HTTP API, called through `$fetch` (network)
- Supabase client (network)
- `localStorage` / `sessionStorage` (browser API)
- `window.ethereum` (wallet API)
- `Date.now()`, `Math.random()`, `crypto.randomUUID()` (environmental nondeterminism)

**Concrete pattern per layer:**

| Layer                                             | Mock                                                | Run for real                                                      |
| ------------------------------------------------- | --------------------------------------------------- | ----------------------------------------------------------------- |
| `server/utils`, `server/mappers`, `server/errors` | nothing                                             | the function under test                                           |
| `server/services/`                                | in-memory repos and in-memory Data provider sources | `server/utils`, `server/mappers`, retry logic, the service itself |
| `server/api/<route>.ts`                           | Alchemy / Supabase                                  | the full Nitro request pipeline via `setup()` + `$fetch()`        |
| `app/composables/queries/*`                       | the network under `$fetch` only                     | `$fetch`, TanStack Query, the composable, real `QueryClient`      |
| `app/components/**/*.vue`                         | stub Nuxt UI primitives (third-party)               | component logic, real DOM                                         |

**Carve-out — child components in a parent test.** You may stub a child component inside a parent component's test **if and only if** the child has its own dedicated test. This avoids double-testing the child while keeping the parent test focused.

```ts
// ✅ Stubbing OK — Token has its own test in test/nuxt/components/portfolio/AssetsTable/Token.test.ts
// The key is the component's auto-import name, folders included; a plain `Token` matches nothing.
const stubs = {
  PortfolioAssetsTableToken: {
    props: ["tokenMetadata"],
    template: '<span data-testid="symbol">{{ tokenMetadata.symbol }}</span>',
  },
  UTooltip: true, // the real one throws without the provider UApp supplies
};
mountSuspended(AssetsTable, { props: { tokens, isLoading: false }, global: { stubs } });
```

If the child has no test of its own, **don't stub it** — that would mean the child's behavior is unverified anywhere.

**Anti-patterns.**

- ❌ Mocking `useQuery` to verify "you passed a `queryFn`" — that tests _that you used TanStack at all_, which is structure. Mock `$fetch` instead and let TanStack run.
- ❌ Mocking your own `mapToPortfolioDto` when testing the service that calls it. Run the real mapper.
- ❌ Mocking your own utility (`roundToTwoDecimals`) when testing a higher layer. It's pure — run it.

---

## 3. What earns a test — the deleting-risk rule

Before writing a test, ask:

> _"If I delete this test, name a specific bug that could ship that wouldn't be caught by other tests, TypeScript, ESLint, or a runtime error in the first 10 seconds of using the feature."_

If you can't name a concrete bug → **don't write the test**.

**Code earns a test when it has at least one of:**

1. **Branching logic** — `if`/`else`, ternaries, `switch`, conditional rendering, optional chaining that handles missing data differently.
2. **Data transformation** — mappers, formatters, parsers, normalizers (input shape ≠ output shape).
3. **Edge / boundary values** — null, undefined, empty array, zero, negative, very large, off-by-one.
4. **Error / failure paths** — rejected promise, 4xx/5xx response, offline, race.
5. **A contract with the outside world** — fetch URL, request body shape, emitted event payload, route param parsing.
6. **A regression you just fixed** — every fixed bug ships with a test that fails on the parent commit and passes on the fix.
7. **Non-obvious correctness** — a future reader would say _"wait, why does it do that?"_.

**Code does NOT earn a test when it's:**

- **Trivial pass-through** — a function that just calls another with no logic between.
- **Type-checked already** — TypeScript already enforces it; a runtime assert adds nothing.
- **Framework behavior** — Vue reactivity, Nuxt auto-imports, TanStack caching. Their authors test these.
- **Pure visual styling** — that a div has class `text-red-500`. Use visual regression tooling or accept the risk.
- **Configuration / constants** — asserting `MAX_RETRIES === 3` proves nothing.
- **Glue code with no decisions** — a page that just composes 3 components and passes props.

There is **no automatic test floor** ("every service must have a test"). The deleting-risk rule is the only gate.

---

## 4. DOM queries and assertions in component tests

**Query priority — pick the highest one that works:**

1. **Accessible role or accessible name** — `wrapper.find('button[aria-label="Connect wallet"]')`, `wrapper.find('[role="dialog"]')`. Mimics how a screen reader, e2e test, or human user identifies the element.
2. **Visible text** — `wrapper.text()`, `wrapper.find('h1').text()`. Best for content assertions.
3. **`data-testid`** — opt-in test hook. Use when (1) and (2) don't apply, or to disambiguate. Convention: `data-testid="net-worth-badge"` (kebab-case, namespaced to the component).
4. **Component reference** — `wrapper.findComponent(Token)`. Only to assert _what props you passed to a child_. Never to reach into the child's internal state.

**Forbidden queries:**

- ❌ `wrapper.find(".text-success-500")` — couples to a Tailwind utility that may change for unrelated reasons.
- ❌ `wrapper.find("div > div > span:nth-child(2)")` — couples to DOM structure.
- ❌ `wrapper.find("#some-id")` — IDs are usually presentational and churn.
- ❌ `wrapper.vm.someInternalRef` — reaches into Vue internals.

**Assertion shape:**

- Assert what the user **perceives**: text, presence/absence, ARIA state, semantic color via stub attribute, input value, emitted event payload.
- Prefer matchers that produce informative diffs (`toBe`, `toEqual`, `toContain`, `toMatchObject`) over boolean coercion (`toBe(true)` on a derived expression).
- ❌ Don't snapshot test entire components — they fail on every cosmetic change and nobody reads the diff. Targeted snapshots are OK for _small, stable, semantic_ outputs (e.g. a parser/formatter result).

**Stub design-system components to expose semantic surfaces.**

```ts
const uiStubs = {
  UCard: { template: '<div><slot name="header" /><slot /></div>' },
  UBadge: {
    inheritAttrs: false,
    props: ["color", "variant", "size"],
    template: '<span data-testid="badge" :data-color="color"><slot /></span>',
  },
  UIcon: {
    inheritAttrs: false,
    props: ["name"],
    template: '<i :data-icon="name" />',
  },
};

// The test asserts on the *meaning* (data-color), not the styling (Tailwind class).
expect(badge.attributes("data-color")).toBe("success");
```

---

## 5. Single-test shape

**Naming.** The full `describe` + `it` reads like a spec line in plain English. Imperative, present tense, behavior-focused. Drop `"should"` — it's filler.

```ts
// ✅ Good
describe("NetWorthCard", () => {
  it("splits totalValue into a dollars-and-cents pair", () => {
    /* … */
  });
  it("pads single-digit cents with a leading zero", () => {
    /* … */
  });
  it("hides the 24h badge when delta data is absent", () => {
    /* … */
  });
});

// ❌ Bad
it("works", () => {
  /* … */
});
it("test 1", () => {
  /* … */
});
it("returns correct value", () => {
  /* … */
});
it("should test the badge", () => {
  /* … */
});
```

**AAA structure with blank lines, no comments.** Blank lines do the work; `// Arrange` comments are noise.

```ts
it("rounds 23.125 to 23.13", () => {
  const input = 23.125;

  const result = roundToTwoDecimals(input);

  expect(result).toBe(23.13);
});
```

**One concept per test.** Multiple `expect`s OK when they support the same concept. The "and" rule: if the test name contains "and", split the test.

```ts
// ✅ Good — one concept (positive badge appearance), three expects on the same badge
it("renders a positive 24h badge in success color with a + sign", async () => {
  const wrapper = await mountCard({ totalValue: 1000, valueChangePercent24h: 5.5 });
  const badge = wrapper.find("[data-testid='badge']");

  expect(badge.attributes("data-color")).toBe("success");
  expect(badge.text()).toContain("+");
  expect(badge.text()).toContain("5.50%");
});

// ❌ Bad — multiple concepts in one test
it("renders badge correctly and disables when no data and pads cents", () => {
  /* … */
});
```

**`describe` nesting: max two levels.**

- Level 1: the unit under test → `describe("NetWorthCard")` or `describe("formatterUtils")`.
- Level 2 (optional): by method (`describe("roundToTwoDecimals")`) or scenario (`describe("when address is null")`).
- 3+ levels is a code smell — extract a separate file or flatten cases into the test name.

**No committed `it.only`, `it.skip`, `xit`, or `describe.only`.** If a test is broken, fix it or delete it. CI must reject `.only`.

**`beforeEach` is for mock reset and fresh fixtures only.** Don't share elaborate setup across tests through `beforeEach` — that creates implicit dependencies. Each test should be readable top-to-bottom on its own. If multiple tests need the same setup, extract a helper function (`mountCard(props)`) — see `NetWorthCard.test.ts` for the pattern.

**Failure messages should self-explain.**

```ts
// ❌ Bad — diff says "expected true, got false"; have to read the test source.
expect(badge.classes().includes("text-success-500")).toBe(true);

// ✅ Good — diff says 'expected "muted", got "success"'; self-evident.
expect(badge.attributes("data-color")).toBe("success");
```

---

## 6. Test data — pragmatic factories

**Default to inline literals or top-of-file `const` in small files.** Extract a factory only when the same shape is duplicated across multiple tests (rule of thumb: 3+ uses, or whenever inline noise is drowning the test's intent).

**When you do extract a factory:**

```ts
// test/factories/portfolio.ts — TokenDto and PortfolioDto are auto-imported in the Nuxt env
export const makeToken = (overrides: Partial<TokenDto> = {}): TokenDto => ({
  network: "eth-mainnet",
  tokenAddress: "0x0000000000000000000000000000000000000001",
  tokenMetadata: { name: "Test Token", symbol: "TST", decimals: 18, logo: null },
  tokenBalance: 1.5,
  tokenValue: 100,
  tokenPrice: 66.67,
  percentage: 100,
  ...overrides,
});

export const makePortfolio = (overrides: Partial<PortfolioDto> = {}): PortfolioDto => ({
  totalValue: 0,
  totalValueChange24h: 0,
  totalValueChangePercent24h: 0,
  tokens: [],
  ...overrides,
});
```

```ts
// In a test — the reader instantly sees what this test is about
it("filters out tokens with zero value", () => {
  const tokens = [makeToken({ tokenValue: 100 }), makeToken({ tokenValue: 0 })];
  // …
});
```

**Rules:**

- Defaults represent a **valid, minimal happy-path** object. The convention: _"the default is correct; this test varies one thing."_
- Each call returns a fresh object (use spread, not a frozen reference). No shared mutable instances across `it` blocks.
- **Type overrides as `Partial<T>`.** TypeScript enforces completeness on the defaults; tests fill only what matters.
- **Per ADR-0003, separate factories per layer.** `makeAlchemyToken` (server-side, for mapper/service tests) is **separate from** `makeToken` (client DTO, for component/composable tests). Don't mix.

**Forbidden anti-patterns regardless of approach:**

- ❌ **Type casts to fudge missing fields** — `{ tokenValue: 100 } as TokenDto`. Defeats the type system. Use a factory or fill the literal.
- ❌ **Top-of-file mutable shared instances.** Tests must not mutate shared state across `it` blocks.
- ❌ **Production data** — real Addresses, real Alchemy responses. Use synthetic addresses (`0x0000…0001`, `0x0000…0002`) — easier to read in failure diffs, no privacy concerns. _Exception:_ dedicated "real-payload contract" fixtures whose entire purpose is detecting upstream API drift.

---

## 7. The test pyramid for Wen365

**Trophy-shaped, with a heavy server-side unit base.** Priority order when adding tests:

**Tier 1 — always test:**

- `server/utils/`, `server/mappers/`, `server/errors/`, `server/config/` — pure functions, branching logic. Cheap, fast unit tests in node env.
- `server/services/` — orchestrators with business logic (filtering, sorting, aggregation). Use the in-memory repos and the in-memory balance and transfer sources. Alchemy behaviour (retry, 429, paging) is tested at `server/providers/alchemy/` with `$fetch` mocked.

**Tier 2 — test when there's logic worth protecting:**

- Composables in `app/composables/` with branching, state, or a route contract.
- Components with conditional rendering, formatting, branching, or user interaction.

**Tier 3 — underinvested today, should grow:**

- **API route handlers in `server/api/`** using `@nuxt/test-utils` `setup()` + `$fetch()` against a test instance. Catches: validation gaps, auth bypass, error leakage, response-shape drift. _Only `/api/health`, `/api/auth/session`, `/api/auth/verify` (single-use nonce) and the Portfolio, Portfolio history and Lots routes (owner checks, Session lifetime, Lots, limit) run through a booted server today; the biggest gap._ A Session-bound case signs in for real through `/api/auth/nonce` and `/api/auth/verify` with a throwaway viem key, and Alchemy is answered at the booted server's global `fetch` by a test-only Nitro plugin passed as `setup({ nuxtConfig: { nitro: { plugins } } })`, which also refuses every outside host it has no answer for. `test/nuxt/api/portfolioRoutes.test.ts` and its `portfolioRoutes.plugin.ts` show both; the plugin also answers Supabase's "no Wallet row" so those routes can answer 200, and records sign-in nonces at `spend_nonce` the way the table's unique key would, and checks a smart contract wallet's signature as WalletConnect's RPC does. A case about the Session lifetime, or about a nonce the server never hands out, seals its cookie itself with h3's `sealSession` and the test's Session password; a Session lifetime case also back-dates the Session's start, since the booted server's clock cannot be moved.

**Tier 4 — defer:**

- Full-page tests for pure layout pages (`index.vue`). `dashboard.vue` decides what a failed Portfolio load shows, so `test/nuxt/pages/dashboard.test.ts` mounts it with the network under `$fetch` and the wallet's account and sign-in stood in, and with the charts stubbed.
- Browser e2e (Playwright/Cypress through real wallet flow). Defer until features stabilize and a regression class consistently escapes Tiers 1–3. The one browser case today, `test/e2e/walletConnect.test.ts`, never walks the wallet flow: it builds the app for production and reads one global in Google Chrome, because a polyfill the bundler drops shows nowhere else.

**Heuristic for adding tests after a feature:**

1. New pure function in `server/utils|mappers|errors|services` → **always** add a test.
2. New API route in `server/api/` → **always** add a route test (`setup()` + `$fetch()`). Assert auth gating, validation errors, success shape.
3. New composable → test only if it has branching, state, or a URL contract.
4. New component → test only if it has conditional rendering, interaction, or formatting logic.
5. **Don't write a "renders without throwing" smoke test.** It catches almost nothing TypeScript doesn't already catch.

**Two specific patterns to reject:**

- ❌ `wrapper.findComponent(NetWorthCard).exists()` from a `dashboard.vue` mount — that tests Vue's rendering, not behavior.
- ❌ `expect(useDemoMode().enabled.value).toBeDefined()` — that tests TypeScript, which already enforces it.

---

## 8. Maintenance — coverage, flakes, deletion, churn

**Coverage.** **No coverage targets.** Coverage is a _diagnostic_, not a goal. Goodhart's Law applies: targets cause meaningless tests that exercise lines without asserting anything. When reviewing a PR, look at _which lines you changed are uncovered_ and ask whether they're risk-bearing. If yes, add a test. If they're trivial pass-throughs, leave them.

**Flakes.** **Zero tolerance.** A flaky test is worse than no test — it teaches the team to ignore CI.

When a test flakes:

1. Investigate the **root cause**: real timer instead of fake, race, shared state, network call leak, async assertion without `await`, ordering dependency, missing `vi.clearAllMocks()`.
2. Fix it the same session.
3. **Forbidden "fixes":** `retry: 3`, `it.skip`, `setTimeout` waits, `try/catch` swallowing the assertion, raised timeouts.
4. If you can't fix it in the same PR → **delete the test**. A deleted test is honest; a flaky test is a lie.

**Deletion criteria.** Delete a test when:

- ✅ The feature it tests was removed.
- ✅ It duplicates another test with strictly broader coverage (kill the narrower one).
- ✅ It tests implementation details that legitimately changed during a refactor, **and** another test still covers the behavior.
- ✅ It's flaky and the root cause isn't fixable now.
- ✅ Its only assertion is trivial (`toBeDefined`, `wrapper.exists()`).
- ✅ Coverage exists at a higher seam that catches the same bug less brittly.

Don't delete a test just because it's currently failing — investigate first.

**Churn signal.** If a refactor that doesn't change behavior requires editing N tests, the tests are over-coupled. The fix is to _rewrite the tests against behavior_ (per §1 / §2), not to keep updating them. AI agents whose PRs edit ≥5 tests for a non-behavior-changing refactor are exhibiting this smell.

---

## Reviewer checklist

Before committing or merging any new or changed test, walk through these in order. Any "no" → reject or rewrite.

1. **Deleting-risk** (§3): can you name a concrete bug this test catches?
2. **Refactor-resilient** (§1): would the test still pass if I rewrote the implementation while keeping observable behavior the same?
3. **Process-boundary mocks only** (§2): does it mock only `$fetch`, Alchemy, Supabase, browser APIs — and nothing inside our own house? (Carve-out: child components with their own dedicated test may be stubbed.)
4. **Robust queries** (§4): no CSS-class queries, no DOM-structure queries, no `wrapper.vm.*`?
5. **Reads as a sentence** (§5): does `describe` + `it` read like a spec line in plain English? One concept per test?
6. **Right tier** (§7): is this test at the cheapest tier that can catch the bug?

---

## Mechanics — Vitest in Wen365

**Project layout** (enforced by `vitest.config.ts`):

- `test/unit/**/*.{test,spec}.ts` — node env, pure logic. Run via `pnpm test:unit`.
- `test/nuxt/**/*.{test,spec}.ts` — Nuxt env (auto-imports, components, composables). Run via `pnpm test:nuxt`.
- `test/e2e/**/*.{test,spec}.ts` — node env, in the unit project. `setup({ browser: true })` builds the app for production and opens it in the installed Google Chrome (`launch: { channel: "chrome" }`; playwright-core downloads no browser). A case aborts every request outside the test server, as `walletConnect.test.ts` does.
- `test/factories/<domain>.ts` — domain-specific factories (when extracted; see §6).
- `test/nuxt/api/**` — API route tests with `setup()` + `$fetch()` (Tier 3 area; should grow).

Both run via `pnpm test`. Always run `pnpm type-check` and `pnpm lint` before claiming work done (per [`../AGENTS.md`](../AGENTS.md)).

**Async + time.**

```ts
beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

it("retries with exponential backoff", async () => {
  const promise = serviceCall();

  await vi.runAllTimersAsync();

  await expect(promise).resolves.toEqual(expected);
});
```

Always restore real timers in `afterEach`. Never `await new Promise(r => setTimeout(r, 1000))`.

**Mock isolation.**

```ts
beforeEach(() => {
  vi.clearAllMocks();
  // re-prime any default mock returns here
});
```

**Composable testing pattern (§2).** Stand in the network under the real client and let TanStack Query run. `$fetch` is a Nuxt auto-import (bound when `#build/fetch.mjs` loads since Nuxt 4.5), so replace it with `mockNuxtImport`; reassigning `global.$fetch` in the test module is too late to take effect. `$fetch` is ofetch, which retries a GET once by itself on a 408, 409, 425, 429, 500, 502, 503 or 504 answer and on a lost connection, and every query turns that off with `retry: false` (`app/AGENTS.md`). A `$fetch` stand-in hides those reads, so it cannot catch a query that forgets. `usePortfolio.test.ts`, `useLots.test.ts` and `LotsState.test.ts` do this:

```ts
import { mockNuxtImport } from "@nuxt/test-utils/runtime";

const { network, client } = await vi.hoisted(async () => {
  const { createFetch } = await import("ofetch");
  const network = vi.fn<typeof fetch>();
  return { network, client: createFetch({ fetch: network }) };
});
mockNuxtImport("$fetch", () => client);

it("does not fetch when address is null", async () => {
  const address = ref<string | null>(null);

  const { data } = usePortfolio(address);
  await flushPromises();

  expect(network).not.toHaveBeenCalled();
  expect(data.value).toBeUndefined();
});
```

A test that neither counts requests nor reads the error a failed request throws may stand in `$fetch` itself, with `const { mockFetch } = vi.hoisted(() => ({ mockFetch: vi.fn() }))` and `mockNuxtImport("$fetch", () => mockFetch)`, as `HoldingPeriodCard.test.ts` does.

**Component testing pattern (§4).** Stub external UI primitives to expose semantic attributes (the `uiStubs` object in §4); render real DOM otherwise.

```ts
async function mountCard(props: Record<string, unknown>) {
  return mountSuspended(NetWorthCard, { props, global: { stubs: uiStubs } });
}
```

**API route test pattern (Tier 3, §7).** Use `@nuxt/test-utils` to boot a test Nuxt instance and call routes via `$fetch`. Mock Alchemy / Supabase at the boundary; let Nitro, validation, error handlers, and the route itself run.

```ts
// test/nuxt/api/portfolio.test.ts
import { setup, $fetch } from "@nuxt/test-utils/e2e";
import { describe, it, expect } from "vitest";

await setup({
  /* test fixture options */
});

describe("/api/portfolio/:address", () => {
  it("returns 401 when unauthenticated", async () => {
    await expect(
      $fetch("/api/portfolio/0x0000000000000000000000000000000000000001"),
    ).rejects.toMatchObject({ statusCode: 401 });
  });
});
```

**Commands.**

```bash
pnpm test          # all tests
pnpm test:unit     # node env only
pnpm test:nuxt     # Nuxt env only
pnpm test:watch    # watch mode
pnpm test:coverage # coverage report (diagnostic only — no targets, see §8)
```

---

## References

- ADRs in [`docs/adr/`](../docs/adr/) — especially ADR-0003 (Alchemy types stay server-side), which dictates separate factories per layer (§6).
- [`CONTEXT.md`](../CONTEXT.md) — domain vocabulary used in test names.
- [Vitest](https://vitest.dev/) and [@nuxt/test-utils](https://nuxt.com/docs/4.x/getting-started/testing).
- [Testing Library — Guiding Principles](https://testing-library.com/docs/guiding-principles) — source for the query priority in §4.
- [Kent C. Dodds — The Testing Trophy](https://kentcdodds.com/blog/the-testing-trophy-and-testing-classifications) — source for the pyramid shape in §7.
