---
reviewed: 072b2ea
---

## Criteria

| AC   | Status | Evidence                                                                                                                                                                                                                                                                                                                                                                               |
| ---- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-1 | met    | `pnpm test` ran: 36 files, 342 tests pass. `git diff origin/main -- test` shows no deleted test file and no removed `it(` or `expect(` line; edits to existing tests are import paths and the `getPortfolio` source argument only.                                                                                                                                                     |
| AC-2 | met    | `test/unit/services/portfolio.recorded.test.ts` (ran, passes): Alchemy adapter and in-memory source both equal the typed expected Portfolio and Snapshot. The fixture and expected value were committed first (`fb36aae`) and passed against the unmoved code.                                                                                                                         |
| AC-3 | met    | `test/unit/services/portfolio.recorded.test.ts › in-memory` (no key, `$fetch` not called, empty source) and `test/unit/providers/alchemy.balanceSource.test.ts` (429, malformed page, malformed Token, 100-page cap, retry, narrowed Networks) pass. Mutating the cap and retries fails them.                                                                                          |
| AC-4 | met    | `test/unit/providers/providersFromEvent.test.ts` (ran, passes): the Alchemy source is shown by the request URL it calls; unknown values and a missing key throw `internal` with no `details`, and `toHttp` sends only the fixed message; `grep -rn alchemyApiKey server` matches only `server/providers/fromEvent.ts` and `server/providers/alchemy/balanceSource.ts` parameter names. |
| AC-5 | met    | `test/unit/config/networkRegistry.test.ts` (ran, passes); `test/unit/config/networks.test.ts` still passes.                                                                                                                                                                                                                                                                            |
| AC-6 | met    | `pnpm lint` exits 0. A scratch file in `server/services/` importing `@server/providers/alchemy` and `../providers/alchemy/schemas` reported two `no-restricted-imports` errors, then was deleted.                                                                                                                                                                                      |
| AC-7 | met    | Read ADR-0008, `CONTEXT.md`, `server/AGENTS.md`, `test/AGENTS.md` and README; `pnpm format:check`, `pnpm lint` exit 0; `pnpm type-check` reports no errors.                                                                                                                                                                                                                            |

## Gate changes

- `eslint.config.mjs` · gate-config · `modified` — justified: AC-6 requires the new `no-restricted-imports` rule; it adds a restriction and relaxes none.

## Friction

- `pnpm build` fails here because the worktree path contains spaces (tsconfig path error); it was not run, only `pnpm type-check`, lint and tests.
- `console.log` is silenced in the unit project, so generating the expected Portfolio needed a file write.
- The contract's AC-1 text could not hold literally: existing tests import the moved Alchemy types and call `getPortfolio` with a key, so the contract narrowed it to assertions up front.

## Known patterns

- `redundant-ref-annotation`: none found (no Vue code touched).

## Review fixes

- [Standards] `server/AGENTS.md:Reference files` stale pointers to `portfolio.service.ts` and "Network I/O" → fixed in `10d528f`
- [Standards] `shared/config/networks.ts` unused `DataProviderId` and unused export `getAlchemyTokensByAddress` → removed in `10d528f`
- [Standards] `portfolio.recorded.test.ts` duplicated expected Snapshot Tokens and an "and" test name → `10d528f`
- [Spec] `test/unit/providers/providersFromEvent.test.ts` asserted only `typeof listTokens` → now asserts the Alchemy request URL
- [Spec] AC-3 default Networks never exercised → new adapter test with no `networks` argument
