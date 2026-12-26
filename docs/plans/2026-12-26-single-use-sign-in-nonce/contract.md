---
title: Make the sign-in nonce single use
type: fix
status: approved
approved: 2026-12-26
issue:
---

## Goal

A signed sign-in message and the cookie that carried its nonce sign a Wallet in once. A second `POST /api/auth/verify` with that pair is refused on every server copy, so whoever copies the pair within the nonce's five minutes cannot start a fresh Session with it.

## Acceptance criteria

- **AC-1:** A regression test reproduces a replayed sign-in: after a sign-in answers 200, a second `POST /api/auth/verify` with the same signed message answers 400 and gives no Session (the cookie it answers with gets 401 from the Portfolio route), both when it carries the cookie `/api/auth/nonce` set and when it carries the cookie the first sign-in gave: it fails before the fix and passes after.
  - Verify: test — two booted route tests in `test/nuxt/api/`, one per cookie, run once against `main` to show both fail.
- **AC-2:** Two `POST /api/auth/verify` requests with the same pair, sent at the same time, sign in once: one answers 200 and the other 400.
  - Verify: test — a booted route test sends both at once; run once against `main` to show it fails.
- **AC-3:** A Wallet still signs in again: a browser holding a Session asks `/api/auth/nonce` for a new nonce, signs a new message, and the Session it gets answers 200 on the Portfolio route.
  - Verify: test — a booted route test.
- **AC-4:** A spent nonce stays refused on every server copy, also after a restart, until its five minutes end. The record is kept in Supabase, and `docs/SUPABASE_SETUP.md` gives the SQL a person runs to create it. Recording a spent nonce also removes the records whose nonce expired over an hour ago, and none sooner, so the table stays small while differing clocks cannot reopen a nonce.
  - Verify: manual — two production server copies with the same Session password share one stand-in Supabase, a local HTTP stub: a pair that signed in on one answers 400 on the other, and again after that copy restarts; read the SQL to confirm one statement both records the nonce and reports whether it was already spent, backed by a uniqueness constraint, and when a record is removed.
- **AC-5:** When Supabase cannot record the spent nonce, because it is unreachable or answers an error such as a missing table, the sign-in answers 502 and gives no Session, rather than going ahead unrecorded.
  - Verify: test — a booted route test seals its own nonce cookie with a nonce the stand-in Supabase answers with an error; `POST /api/auth/verify` answers 502 and the cookie it answers with gets 401 from the Portfolio route.
- **AC-6:** A nonce cookie without an expiry, which the server never sets, is refused as an expired one is: `POST /api/auth/verify` answers 400 and gives no Session.
  - Verify: test — a booted route test seals such a cookie itself; run once against `main` to show it fails.
- **AC-7:** The README's sign-in steps say a signed message signs in once.
  - Verify: manual — read the README against the tests.
- **AC-8:** The project's gates pass.
  - Verify: command — `pnpm format:check`, `pnpm type-check`, `pnpm lint` and `pnpm test run` exit 0.

## Out of scope

- Revoking a Session before its seven days end, at sign-out or otherwise: a copied signed-in cookie keeps working until then. Single use covers only the sign-in pair.
- Changing the nonce lifetime, what the signed message holds, or the app's sign-in steps.
- Changing the answer of other refused sign-ins, such as an expired or unknown nonce, which stay at 400.
- Creating the table in the project's Supabase: a person does that from `docs/SUPABASE_SETUP.md` before the change deploys, since sign-in fails without it.
- What the app shows on a refused sign-in, whether 400 or 502: it treats every refusal alike today.
- Whether a refused sign-in spends its nonce: the server clears the browser's Session cookie on every refusal, so a person always asks for a new nonce.

## Amendments

<!-- After approval only. Each: `- YYYY-MM-DD — AC-n: what changed — why`. Bump `approved:` in the same commit, only on the human's explicit approval. Never edit anything above this section after approval. -->
