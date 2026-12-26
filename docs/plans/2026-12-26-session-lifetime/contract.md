---
title: Give the Session a lifetime the server enforces
type: fix
status: approved
approved: 2026-12-26
issue:
---

## Goal

A copied Session cookie stops working once its Session is older than seven days: the server refuses it on every route that requires a Session, so a person signs in with their Wallet again after that. The seven days count from the sign-in.

## Acceptance criteria

- **AC-1:** A regression test reproduces a Session that never expires: a Session cookie sealed the way the server seals one today, with no expiry of its own, for the Wallet whose Address is in the path, signed in seven days and one minute ago, answers 401 on every route that requires a Session (today the Portfolio, Portfolio history and Lots routes): it fails before the fix and passes after. A cookie sealed before this change counts from when it was first sealed.
  - Verify: test — a booted route test in `test/nuxt/api/` per route, run once against `main` to show it fails.
- **AC-2:** The same cookie signed in six days, 23 hours and 59 minutes ago still answers 200 to its Wallet on those three routes.
  - Verify: test — a booted route test per route beside AC-1's.
- **AC-3:** The seven days count from the sign-in, also when the browser already holds a Session cookie first sealed earlier, such as one from a visit six days and 23 hours ago: the Session that sign-in gives begins at the sign-in, and its cookie expires seven days after it.
  - Verify: test — a booted test signs in through `/api/auth/nonce` and `/api/auth/verify` carrying that earlier cookie, then reads when the Session it was given begins (unsealed with the test's Session password) and the `Expires` attribute of its cookie; run once against code that sets the lifetime without this part to show it fails.
- **AC-4:** An expired Session reads as no Session: `GET /api/auth/session` answers AC-1's cookie exactly as it answers a request with no cookie, which the app reads as signed out.
  - Verify: test — a booted route test comparing both answers.
- **AC-5:** Signing in again replaces an expired Session: a sign-in made while the browser holds AC-1's cookie gives a Session that answers 200 to its Wallet on the Portfolio route.
  - Verify: test — a booted test signs in carrying AC-1's cookie, then reads the Portfolio route.
- **AC-6:** The README's sign-in steps say the server accepts a Session for seven days from its sign-in.
  - Verify: manual — read the README against the tests.
- **AC-7:** The project's gates pass.
  - Verify: command — `pnpm format:check`, `pnpm type-check`, `pnpm lint` and `pnpm test run` exit 0.

## Out of scope

- A lifetime that renews while a person keeps using the app (an idle timeout); the lifetime is fixed from the sign-in.
- A documented per-deployment setting for the lifetime. Nuxt's own `NUXT_SESSION_MAX_AGE` override stays undocumented and unchecked.
- Revoking a Session before its lifetime ends, other than changing `NUXT_SESSION_PASSWORD`, which signs everyone out.
- Any screen change. A tab open when its Session expires keeps its signed-in look until a read answers 401 or the page reloads. The Lots card already asks a person to sign in again on a 401; the dashboard's handling of a 401 on the Portfolio read stays as it is.
- Changing the sign-in flow, the nonce lifetime, or the Wallet Address and chain a Session holds.

## Amendments

<!-- After approval only. Each: `- YYYY-MM-DD — AC-n: what changed — why`. Bump `approved:` in the same commit, only on the human's explicit approval. Never edit anything above this section after approval. -->
