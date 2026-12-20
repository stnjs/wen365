---
pr: 39
path: full
---

## Contract

| AC   | Result      | Pattern                              |
| ---- | ----------- | ------------------------------------ |
| AC-1 | delivered   |                                      |
| AC-2 | delivered   |                                      |
| AC-3 | delivered   |                                      |
| AC-4 | delivered   |                                      |
| AC-5 | amended     |                                      |
| AC-6 | substituted | `verify-layer-substituted`           |
| AC-7 | substituted | `criterion-assumes-absent-behaviour` |
| AC-8 | amended     |                                      |

## Added

- `usePortfolio.ts` and `usePortfolioHistory.ts` type the URL as a plain `string` to get past TS2321 in typed `$fetch` → `undocumented-tooling-quirk`
- `useLots.ts` keeps Lots fresh for 10 minutes on the client → `unrequested-scope`
- the landing page drops the tracker's roadmap tile and its grid goes from 4 to 3 columns → `unrequested-scope`
- the landing page's dashboard preview gains a "FIFO per Token" tag → `unrequested-scope`
- `holdingPeriod.ts` keeps the date rule in a table keyed by purchase date, from the plan and ADR-0007 → `plan-detail-missed`
- the card repeats "Not financial or tax advice." as the plan asks, which no criterion named → `plan-detail-missed`
- the card header gains a "long-term after one year" subtitle → `unrequested-scope`
- the Alchemy transfer source drops self-transfers → `contract-misses-edge-case`
- the Alchemy transfer source fails a JSON-RPC error body or a non-hex amount as an upstream failure → `contract-misses-edge-case`
- the Alchemy transfer source skips a transfer with no amount or decimals → `contract-misses-edge-case`
- the Alchemy transfer source keeps two calls in flight with `runLimited` → `unlisted-supporting-change`
- the Alchemy transfer source logs one "Transfer history read" line per request → `unlisted-supporting-change`
- the FIFO replay dates a carried arrival's uncovered part on arrival, orders same-instant transfers and rescales across decimals → `contract-misses-edge-case`
- Token rows break ties by larger value → `contract-misses-edge-case`
- a Lot of unknown origin shows a third label, "Not in the transfer history" → `unrequested-scope`
- `pnpm known-tokens` lists only top-250 coins with contracts on at least two Networks → `underspecified-criterion`
- every Network in the registry gains a `coingeckoPlatform` field for the known-Token script → `unlisted-supporting-change`
- `CONTEXT.md` defines **Transfer source** → `unlisted-supporting-change`
- ADR-0008 names `TransferSource` as a port → `unlisted-supporting-change`
- the restricted-import lint message says "Data provider ports" → `unlisted-supporting-change`
- a separate `lot.mapper.ts` with its own unit test → `unlisted-supporting-change`
- a test factory for Alchemy transfers → `unlisted-supporting-change`

## Corrections

- @coderabbitai `app/components/holdingPeriod/HoldingPeriodCard.vue:156` countdowns built once from `new Date()` did not move on at midnight on an open dashboard → `clock-read-once`
- @coderabbitai `server/providers/alchemy/transferSource.ts:148` `runLimited` kept starting transfer lists after one had failed → `work-after-failure`
- @coderabbitai `server/providers/transferSource.inmemory.ts:19` the in-memory transfer source returned truncated Networks' transfers that the port promises to leave out → `stand-in-drifts-from-port`
- @coderabbitai `server/utils/fifo.ts:131` carried Lots were rescaled one by one, so fractions lost across decimals became a transfer-dated remainder → `per-item-rounding`
- @coderabbitai `server/utils/fifo.ts:154` a send in the same block as a carried arrival ran before the carry and spent the newer Lot → `unchecked-tie-order`
- @coderabbitai `test/nuxt/components/holdingPeriod/HoldingPeriodCard.test.ts:116` the card tests built UTC instants and failed in time zones of UTC+12 and beyond → `time-zone-dependent-test`

## Self-caught

- "holdings", an avoided alias of Portfolio, named Lot types, files and functions → `avoided-alias-in-names`
- the card hand-built a list and a table where Nuxt UI has `UAccordion` and `UTable` → `hand-built-ui`
- the card test found rows by `li > button` → `structural-test-query`
- test names joined two behaviours with "and" across six test files → `compound-test-name`
- a new mapper had no test and handled the undated case twice → `untested-new-module`
- the row group was a bare number → `primitive-obsession`
- `qualifies` and `rank` did not say what they decide → `mysterious-name`
- the dashboard cast the query error to find a 401 → `cast-to-inspect-error`
- the build added a swap origin, a no-pairing rule for trades and a transaction hash on every transfer → `unrequested-scope`
- no route test ran through the Nitro pipeline that AC-6 names → `verify-layer-substituted`
- the demo test asserted no date, and the 401 wiring, retry count and surplus threshold went unasserted → `test-asserts-too-little`
- the replay rescanned earlier arrivals and re-parsed dates, so 15,000 transfers took 10 s → `quadratic-scan`
- the card did not repeat "Not financial or tax advice" as the plan asks → `plan-detail-missed`
- phone widths hid the Long-term date of an expanded Lot → `plan-detail-missed`
- `test/AGENTS.md` still said every route test boots Nitro → `stale-guidance`
- a comment said two calls in flight stay under the plan's rate limit → `inaccurate-comment`
- no run showed the new tests failing against broken code → `missing-red-evidence`
- a bridge of a Token's whole balance restarted its dates, since the Network it left was never read → `query-scope-misses-history`
- a bridge's send ran before another send in its block and carried the oldest Lot's date → `unchecked-tie-order`
- a two-hop bridge's onward send, in the block where its carried arrival landed, ran by id and carried the oldest Lot's date → `unchecked-tie-order`
- `fifo.ts` and ADR-0007 said a carried date is never early and listed gas as date unknown, though gas the history misses can date a bridge early → `inaccurate-comment`

## Friction

- TS2321 in typed `$fetch` once more types were exported, in a file this change did not touch → `undocumented-tooling-quirk`
- a booted route test has no signed-in Session or in-memory sources, and its 401 needs `NUXT_SESSION_PASSWORD` → `booted-route-test-setup`
- AC-7 named a dashboard prompt for an ended Session that does not exist → `criterion-assumes-absent-behaviour`
- Nuxt auto-imports silently dropped a second `LotOrigin` with only a test-run warning → `undocumented-tooling-quirk`
- the agent-workflow script tests time out at 5 s under parallel load → `parallel-test-timeouts`
- table cells read without spaces in component tests, and `formatCurrency` drops `.00` → `component-test-blind-spot`
- the first phone screenshot showed truncated symbols and uneven columns that every component test passed → `component-test-blind-spot`
- `pnpm dev` stops at a Supabase error page without stand-in variables, even in demo mode → `undocumented-tooling-quirk`
- stubbed `UAccordion` and `UTable` mean only screenshots see the real components → `component-test-blind-spot`
- the known-Token script imports the TypeScript Network registry through Node's type stripping → `undocumented-tooling-quirk`
- `test/AGENTS.md` asks for synthetic Addresses, but the known-Token tests need USDC's real contracts → `guidance-conflict`
- the booted test server warns that bigint literals are not in Nitro's `es2019` target → `undocumented-tooling-quirk`
