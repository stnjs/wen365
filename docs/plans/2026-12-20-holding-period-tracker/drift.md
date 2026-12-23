---
pr: 39
path: full
---

## Contract

| AC   | Result    | Pattern |
| ---- | --------- | ------- |
| AC-1 | amended   |         |
| AC-2 | delivered |         |
| AC-3 | delivered |         |
| AC-4 | amended   |         |
| AC-5 | amended   |         |
| AC-6 | amended   |         |
| AC-7 | amended   |         |
| AC-8 | amended   |         |

## Added

- `GET /api/holdings/:address` limits one IP address to 10 reads a minute, found by CodeRabbit as an unbounded Alchemy spend and approved by the human → `underspecified-criterion`
- `usePortfolio.ts` and `usePortfolioHistory.ts` type the URL as a plain `string` to get past TS2321 in typed `$fetch` → `undocumented-tooling-quirk`
- `holdingPeriod.ts` keeps the date rule in a table keyed by purchase date, from the plan and ADR-0007 → `plan-detail-missed`
- the Alchemy transfer source drops self-transfers → `contract-misses-edge-case`
- the Alchemy transfer source fails a JSON-RPC error body or a non-hex amount as an upstream failure → `contract-misses-edge-case`
- the Alchemy transfer source skips a transfer with no amount or decimals → `contract-misses-edge-case`
- the Alchemy transfer source keeps two calls in flight with `runLimited` → `unlisted-supporting-change`
- the Alchemy transfer source logs one "Transfer history read" line per request → `unlisted-supporting-change`
- the FIFO replay dates a carried arrival's uncovered part on arrival, orders same-instant transfers and rescales across decimals → `contract-misses-edge-case`
- `pnpm known-tokens` lists only top-250 coins with contracts on at least two Networks → `underspecified-criterion`
- every Network in the registry gains a `coingeckoPlatform` field for the known-Token script → `unlisted-supporting-change`
- `CONTEXT.md` defines **Transfer source** → `unlisted-supporting-change`
- ADR-0008 names `TransferSource` as a port → `unlisted-supporting-change`
- the restricted-import lint message says "Data provider ports" → `unlisted-supporting-change`
- a separate `lot.mapper.ts` with its own unit test → `unlisted-supporting-change`
- a test factory for Alchemy transfers → `unlisted-supporting-change`

## Corrections

- @coderabbitai `server/providers/alchemy/transferSource.ts:148` `runLimited` kept starting transfer lists after one had failed → `work-after-failure`
- @coderabbitai `server/providers/transferSource.inmemory.ts:19` the in-memory transfer source returned truncated Networks' transfers that the port promises to leave out → `stand-in-drifts-from-port`
- @coderabbitai `server/utils/fifo.ts:131` carried Lots were rescaled one by one, so fractions lost across decimals became a transfer-dated remainder → `per-item-rounding`
- @coderabbitai `server/utils/fifo.ts:154` a send in the same block as a carried arrival ran before the carry and spent the newer Lot → `unchecked-tie-order`
- @coderabbitai `server/utils/fifo.ts:179` an onward bridge in the same second as the hop before replayed its send before the carried arrival, so it carried the oldest Lot's date → `unchecked-tie-order`
- @coderabbitai `server/utils/fifo.ts:186` two Networks bridging to each other in one second were ordered by an arbitrary pick, which dated one Network's Lot earlier than the other order would → `unchecked-tie-order`
- @coderabbitai `test/nuxt/api/holdings.test.ts:6` five of six route cases called the handler instead of the booted Nitro pipeline the criterion names → `verify-layer-substituted`
- @coderabbitai `server/services/lots.service.ts:60` a bridge carried dates before the gas its Network's history misses was set aside, so a carried date could be early → `contract-misses-edge-case`
- @coderabbitai `server/services/lots.service.ts:114` the balance was read before the transfer history, so a send landing between the two reads hid gas from the set-aside and dated part of a bridge early → `reads-from-different-moments`
- @coderabbitai `server/errors/toHttp.ts:48` a failed fetch's message was logged whole, with the Alchemy API key in the URL's path → `secret-in-log`
- @coderabbitai `server/providers/alchemy/transferSource.ts:97` a transfer list kept asking for pages after another list had failed the read → `work-after-failure`
- @coderabbitai `server/providers/alchemy/transferSource.ts:19` internal transfers were not read on Base, where Alchemy serves them → `query-scope-misses-history`
- @coderabbitai `server/AGENTS.md:18` the rule said every adapter returns `shared/types/` DTOs, but the transfer port returns server-only types → `stale-guidance`
- @coderabbitai `docs/patterns/unlisted-supporting-change.md:11` the pattern asked criteria to name implementation choices, against the rule that criteria state observable behaviour → `guidance-conflict`
- @coderabbitai `docs/patterns/quadratic-scan.md:13` the Good line bounded the window but not repeated scans of the same candidates → `inaccurate-comment`
- @coderabbitai `docs/patterns/inaccurate-comment.md:13` the Good line said retries absorb a 429, though the last attempt can still be rate-limited → `inaccurate-comment`
- @coderabbitai `docs/patterns/untested-new-module.md:9` the pattern asked every new module for its own test, against the rule that coverage at a higher seam is enough → `guidance-conflict`
- @coderabbitai `docs/patterns/verify-layer-substituted.md:13` the Good line let a disclosure stand for a Verify layer, where only an approved amendment changes it → `guidance-conflict`

## Self-caught

- "holdings", an avoided alias of Portfolio, named Lot types, files and functions → `avoided-alias-in-names`
- test names joined two behaviours with "and" in the FIFO, adapter and service tests → `compound-test-name`
- a new mapper had no test and handled the undated case twice → `untested-new-module`
- `qualifies` and `rank` did not say what they decide → `mysterious-name`
- the build added a swap origin, a no-pairing rule for trades and a transaction hash on every transfer → `unrequested-scope`
- no route test ran through the Nitro pipeline that AC-6 names → `verify-layer-substituted`
- the surplus side of the squaring threshold went unasserted → `test-asserts-too-little`
- the replay rescanned earlier arrivals and re-parsed dates, so 15,000 transfers took 10 s → `quadratic-scan`
- `test/AGENTS.md` still said every route test boots Nitro → `stale-guidance`
- a comment said two calls in flight stay under the plan's rate limit → `inaccurate-comment`
- no run showed the new tests failing against broken code → `missing-red-evidence`
- a bridge of a Token's whole balance restarted its dates, since the Network it left was never read → `query-scope-misses-history`
- a bridge's send ran before another send in its block and carried the oldest Lot's date → `unchecked-tie-order`
- a two-hop bridge's onward send, in the block where its carried arrival landed, ran by id and carried the oldest Lot's date → `unchecked-tie-order`
- `fifo.ts` and ADR-0007 said a carried date is never early and listed gas as date unknown, though gas the history misses can date a bridge early → `inaccurate-comment`
- the self-check's AC-6 row still said five route cases skipped the Nitro pipeline and cited a removed test → `stale-guidance`
- the booted 403 test no longer showed that a forbidden request reads nothing first → `test-asserts-too-little`
- `fifo.ts` and ADR-0007 said each bridge sets aside that many units, though each pool is topped up to that many across its bridges → `inaccurate-comment`
- after a second balance read, squaring still used the first read and kept the gas set aside for a bridge with its early date on the sending Network → `reads-from-different-moments`
- no test read a second balance higher than the first, so taking the later read instead of the lower one went unnoticed → `test-asserts-too-little`

## Friction

- TS2321 in typed `$fetch` once more types were exported, in a file this change did not touch → `undocumented-tooling-quirk`
- a booted route test has no signed-in Session or in-memory sources, and its 401 needs `NUXT_SESSION_PASSWORD` → `booted-route-test-setup`
- Nuxt auto-imports silently dropped a second `LotOrigin` with only a test-run warning → `undocumented-tooling-quirk`
- the agent-workflow script tests time out at 5 s under parallel load → `parallel-test-timeouts`
- the known-Token script imports the TypeScript Network registry through Node's type stripping → `undocumented-tooling-quirk`
- `test/AGENTS.md` asks for synthetic Addresses, but the known-Token tests need USDC's real contracts → `guidance-conflict`
- the booted test server warns that bigint literals are not in Nitro's `es2019` target → `undocumented-tooling-quirk`
- one of twenty rounds of the booted holdings test skipped all six cases at setup while the machine was heavily loaded → `parallel-test-timeouts`
- the Nuxt Vitest environment has no file URL in `import.meta.url`, so the test's Nitro plugin path is resolved from the repo root → `undocumented-tooling-quirk`
