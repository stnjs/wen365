---
title: Tighten the Lots endpoint before the dashboard card calls it
type: feat
status: approved
approved: 2026-12-24
issue:
---

## Goal

Before the dashboard card becomes the Lots endpoint's first caller, a caller over the per-IP limit gets a status of its own that differs from an Alchemy outage, a Lot's shape says by type what it can hold, each Token's Lots arrive with its balance and value, every Portfolio route checks the Session owner through one helper, and the endpoint lives under the Portfolio it reads. Nothing on screen changes.

## Acceptance criteria

- **AC-1:** A signed-in caller's IP address reading the Lots endpoint an 11th time within a minute gets 429 with a `Retry-After` header holding the seconds until the window frees, and the client-safe message "Too many requests"; a rate-limit answer from Alchemy still gets 503. A read refused with 400, 401 or 403 uses no allowance, a 429 read uses none, and another IP address is counted separately.
  - Verify: test — booted route test for the 11th read (status, header, message), a second IP address sent in `x-forwarded-for`, and uncounted 400, 401 and 403 refusals; a booted or unit test where Alchemy answers 429 and the route answers 503; `toHttp` unit tests for both statuses.
- **AC-2:** A Lot with a purchase date says it arrived by `transfer` or `bridge`; a Lot with its date unknown has `acquiredAt` null and origin `unknown`. A dated Lot with origin `unknown`, or a Lot with date unknown and origin `bridge`, does not type-check.
  - Verify: test — mapper unit tests for both kinds of Lot; type-level assertions with `@ts-expect-error` cases that `pnpm type-check` covers, shown once to fail when one expectation is removed.
- **AC-3:** Each Token in the Lots answer carries its balance and USD value, the balance being the one its Lots were squared against (the lower of the two Portfolio reads when the history was recent, otherwise the Portfolio's), so a Token's balance never disagrees with its Lots. A Token whose history is too long (`historyTooLong` true) has no `lots` property by type and in the answer; every other Token has `lots`.
  - Verify: test — route test with a mixed Portfolio and a too-long Token comparing balance and value to the Portfolio route's; a service test where the second read is lower and the balance follows it; a type-level assertion that a too-long Token with `lots` does not type-check.
- **AC-4:** On the Portfolio, Portfolio history and Lots routes, which are all of the Session-bound Portfolio routes: no Session or an expired one answers 401 first, then a malformed Address answers 400, then another Wallet's Address answers 403, and the owner's Address in any casing answers 200, read as the same Wallet. The Lots limit is still counted only after these checks pass.
  - Verify: test — booted route tests for 401, 400, 403 and an owner read in lower and checksummed casing on each of the three routes; command — `grep -rn "requireUserSession" server/api` shows it only inside the one shared helper the three handlers call.
- **AC-5:** The Lots endpoint is `GET /api/portfolio/:address/lots`, beside the history route, and `GET /api/holdings/:address` answers 404. The limiter, tests and fixtures use the Lots name.
  - Verify: test — booted route test of the new path with a matching Session and of the old path; command — `grep -rniI holdings server test shared app scripts README.md CONTEXT.md` prints only the dashboard and landing-page marketing lines and `CONTEXT.md`'s avoid list.
- **AC-6:** ADR-0004's kind list and status mapping include the new kind; `server/AGENTS.md`'s error table, handler shape and limiter paragraph, ADR-0007, the README and `test/AGENTS.md` describe the new kind, helper and path. Approving this contract approves an amendment to the holding-period contract for its AC-6 limit status and path, with its `approved:` bumped in the same commit.
  - Verify: manual — read the changed documents against the code.
- **AC-7:** The project's gates pass.
  - Verify: command — `pnpm format:check`, `pnpm type-check`, `pnpm lint` and `pnpm test` exit 0.

## Out of scope

- Merging the replay, surplus and squaring steps of `getLots` into one function; it waits for the dashboard card's neighbouring work on the same code.
- Exact balance arithmetic (ADR-0008 stays) and the dashboard card's retry setting.
- Any limit on the Portfolio or history routes, a shared limiter store, and any dashboard or other screen change.
- A redirect or alias from the old path: no caller exists yet.
- The limit's size and window (10 a minute stays), the client composable for Lots, and `CONTEXT.md` changes.

## Amendments

<!-- After approval only. Each: `- YYYY-MM-DD — AC-n: what changed — why`. Bump `approved:` in the same commit, only on the human's explicit approval. Never edit anything above this section after approval. -->

- 2026-12-24 — AC-4: the grep Verify searches `server`, where the one call sits in `server/utils/requireOwnedAddress.ts`, and the criterion no longer requires 401 for an expired Session until the project sets a Session lifetime, a gap that predates this change and is left to separate work — the command named `server/api`, which finds nothing, and no Session can expire to test it
- 2026-12-24 — AC-5: the grep Verify may also match the old-path regression test the criterion requires, so it prints only that test, the dashboard and landing-page marketing lines and `CONTEXT.md`'s avoid list — the test must name the old path to prove it answers 404
