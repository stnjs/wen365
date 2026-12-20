---
title: Put the Portfolio's data provider behind a BalanceSource port
type: refactor
status: approved
approved: 2026-12-20
issue:
---

## Goal

The Portfolio and the daily Snapshot read Token balances through a `BalanceSource` port instead of calling Alchemy directly, so a later data provider is one adapter and one setting. Nothing a person sees changes: Portfolio and Snapshot output stay identical.

## Acceptance criteria

- **AC-1:** Existing tests pass without modification of their assertions. Only import paths and the arguments that select the balance source may change in existing test files.
  - Verify: command — `pnpm test` is green; `git diff main --stat -- test` shows no deleted test file, and no `it(` or `expect(` line present on main is removed or altered. Moving a case to another file does not count; new adapter tests are additions.
- **AC-2:** For a fixture of Alchemy tokens-by-address pages with synthetic Addresses, the Portfolio built through the Alchemy adapter (`$fetch` replaying the pages) deep-equals the Portfolio built through the in-memory balance source seeded with the equivalent provider-neutral balances, and both equal a committed expected Portfolio. A Snapshot created from each has the same total value and Tokens.
  - Verify: test — new cases in `test/unit/services/portfolio.service.test.ts` and `snapshot.service.test.ts`. The fixture and the expected Portfolio land in the first commit, which passes against the unmoved code, so the expected value predates the move.
- **AC-3:** The Portfolio and Snapshot services run with no Alchemy API key and no `$fetch` when given an in-memory balance source, and an empty source yields an empty Portfolio. The Alchemy adapter keeps today's outcomes: HTTP 429 becomes a rate-limited error; a malformed page or Token fails the whole read as `upstreamFailed("alchemy")`; more than 100 pages fails as `upstreamFailed("alchemy")`; a transient failure is retried as before; and `SUPPORTED_NETWORKS` still limits the Networks it queries.
  - Verify: test — service tests with the in-memory source; adapter tests with `$fetch` mocked to answer 429, a malformed page, a malformed Token, an endless `pageKey`, one transient failure, and a narrowed `SUPPORTED_NETWORKS`. The in-memory source lives in `server/`, beside the other in-memory adapters (ADR-0005).
- **AC-4:** `providersFromEvent(event)` returns the Alchemy-backed balance source when the `dataProvider` runtime setting (env `NUXT_DATA_PROVIDER`) is unset or `alchemy`. For any other value, or when the setting is `alchemy` and the Alchemy API key is missing, it throws an `internal` DomainError (HTTP 500) whose client message names no setting value. The Portfolio route and the Snapshot cron obtain their source only through it.
  - Verify: test — unit tests of `providersFromEvent` with stub events for the three cases; `grep -r alchemyApiKey server` matches only the `providersFromEvent` module and the adapter folder.
- **AC-5:** Each Network in the registry carries a slug per Data provider. `alchemySlug` remains and equals the `alchemy` entry, `NetworkId` and the supported-Network list are unchanged, and the Alchemy adapter takes its Network slugs from that map.
  - Verify: test — a registry test asserts every Network has a non-empty `alchemy` slug equal to `alchemySlug`; existing `networks.test.ts` passes.
- **AC-6:** Importing the Alchemy adapter folder or the Alchemy response types fails `pnpm lint` everywhere except that folder, the module defining `providersFromEvent`, and `test/**`; the repository itself lints clean.
  - Verify: command — `pnpm lint` exits 0; a scratch file in `server/services/` that imports each reports `no-restricted-imports`, then is deleted.
- **AC-7:** ADR-0008 (ADR-0007 is reserved for the holding-period tracker) records the decision, links ADR-0003, ADR-0004, ADR-0005 and ADR-0006, and states that Alchemy response types move out of `server/types/` from ADR-0003's location. `CONTEXT.md` defines **Data provider** and **Balance source** and no longer ties **Portfolio** or **Network** to Alchemy alone. `server/AGENTS.md` (layers, handler example, upstream rules), `test/AGENTS.md` (boundary table) and the README (`NUXT_DATA_PROVIDER`) match the new structure.
  - Verify: manual — read the five documents; `pnpm format:check`, `pnpm type-check` and `pnpm lint` exit 0.

## Out of scope

- Any transfer-history port or the holding-period tracker; these build on this change afterwards.
- A Zerion adapter or any second live data provider.
- Changing Portfolio output, the dust floor, the blocklist, Network list, Supabase schema or client code.
- The price source if separate from balances, retry or rate-limit behaviour, renaming `NetworkId` values or stored Snapshot slugs, and any client display of the Data provider.
- Moving the blocklist, dust floor, deduplication or percentage logic out of the service into the adapter.

## Amendments

<!-- After approval only. Each: `- YYYY-MM-DD — AC-n: what changed — why`. Bump `approved:` in the same commit, only on the human's explicit approval. Never edit anything above this section after approval. -->
