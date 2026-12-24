---
pr: 40
path: full
---

## Contract

| AC   | Result    | Pattern |
| ---- | --------- | ------- |
| AC-1 | delivered |         |
| AC-2 | delivered |         |
| AC-3 | delivered |         |
| AC-4 | amended   |         |
| AC-5 | amended   |         |
| AC-6 | delivered |         |
| AC-7 | delivered |         |

## Added

- a catch-all `server/api/[...path].ts` so the old path and every unknown API path answer 404 (chosen by the human after review) → `unlisted-supporting-change`

## Corrections

- @coderabbitai `server/services/lots.service.ts:120` a lowered balance's value was rounded while the Portfolio's is not → `per-item-rounding`
- @coderabbitai `test/unit/utils/requireOwnedAddress.test.ts:52` the casing test used a digit-only Address, so it could not fail on casing → `test-asserts-too-little`
- @coderabbitai `docs/plans/2026-12-24-lots-endpoint-fixes/contract.md:22` the AC-4 grep searched `server/api`, where the helper's call does not sit → `underspecified-criterion`
- @coderabbitai `docs/plans/2026-12-24-lots-endpoint-fixes/contract.md:24` the AC-5 grep matched the old-path regression test the criterion requires → `underspecified-criterion`
- @stnjs `server/api/[...path].ts:12` the catch-all threw an error only to catch it on the next line → `needless-indirection`

## Self-caught

- the AC-4 grep searches `server/api` while the helper lives in `server/utils`, and no Session lifetime exists to test expiry; both amended after a review comment, with the human's go-ahead → `underspecified-criterion`
- the AC-5 grep also matches the old-path regression test the criterion requires, amended after a review comment → `underspecified-criterion`
- the limiter, test files and plugin still said holdings → `avoided-alias-in-names`
- README, `server/AGENTS.md`, `test/AGENTS.md` and ADR-0007 named the old path and 503 → `stale-guidance`
- two compound test titles joined two behaviours each → `compound-test-name`
- test comments and a self-check note claimed things the code did not do (route comments, session expiry, session casing) → `inaccurate-comment`
- new tests had no kept transcript failing against broken code → `missing-red-evidence`
- AC-7 evidence cited a run that was not exit 0, a habit later review rounds caught again at four heads → `stale-guidance`

## Friction

- the agent-workflow `self-check-lint` CLI test timed out once under parallel load and passes alone → `parallel-test-timeouts`
- the removed path answered 200 with the app page because `ssr: false` falls back to it, and the contract's Verify line assumed 404 → `contract-misses-edge-case`
- the booted Portfolio and history routes could answer 200 only after the stub plugin learned Supabase's no-Wallet answer → `booted-route-test-setup`
- a chained `sed -i` failed on macOS and the first approval commit missed the status flip → `undocumented-tooling-quirk`
