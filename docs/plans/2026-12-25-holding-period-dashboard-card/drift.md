---
pr: 45
path: full
---

## Contract

| AC   | Result    | Pattern |
| ---- | --------- | ------- |
| AC-1 | amended   |         |
| AC-2 | amended   |         |
| AC-3 | amended   |         |
| AC-4 | delivered |         |
| AC-5 | delivered |         |
| AC-6 | delivered |         |
| AC-7 | delivered |         |
| AC-8 | delivered |         |

## Added

- `useLots.ts` reads again after a 401 or 403 once the Session changes, with a test → `unrequested-scope`
- The table opens the first Token's row by default and keeps it open when the rows reorder → `unrequested-scope`
- A "Sorted by next long-term date" caption above the table → `unrequested-scope`
- Entry animations on the bar, rows and timeline marks → `unrequested-scope`
- The card's Next up rows show the Token's logo in the avatar when its metadata has one, as the page's table does, and the symbol otherwise → `unrequested-scope`
- The landing preview shows a "FIFO per Token" label where the "Coming soon" badge was → `unrequested-scope`
- The views roll over at midnight through a minute clock, since no criterion names a page left open past a day → `contract-misses-edge-case`
- Timeline labels move to a second row or flip near the axis end so neighbouring months never overlap → `contract-misses-edge-case`
- The dashboard's connect prompt moved into `ConnectWalletPrompt.vue` so the page can show it → `unlisted-supporting-change`
- The landing roadmap grid goes from four columns to three once the tracker leaves it → `unlisted-supporting-change`
- `app/AGENTS.md` and `test/AGENTS.md` lines on the HTTP client's own GET retry and the network stand-in → `unlisted-supporting-change`
- The README `pages/` tree line and an ADR-0007 Consequences line on the shared answer → `unlisted-supporting-change`
- `test/factories/lots.ts` for the dated and undated Lot helpers → `unlisted-supporting-change`

## Corrections

- @coderabbitai `app/components/holdingPeriod/HoldingPeriodBar.vue:49` the bar's segments had no accessible name, since Nuxt UI reads `label` and the code set `name` → `missing-accessible-name`
- @coderabbitai `app/composables/queries/useLots.ts:55` an unwatched Lots answer was dropped after TanStack's default five minutes, and the test client's `gcTime: Infinity` hid it → `stand-in-drifts-from-port`
- @coderabbitai `app/composables/queries/useLots.ts:64` a read under way at sign-in that was refused afterwards left the expired-Session state up → `async-race-unhandled`
- @coderabbitai `app/composables/queries/useLots.ts:79` only the view that saw the sign-in marked its read, so a view opened during that read showed its refusal as an expired Session → `async-race-unhandled`
- @coderabbitai `test/nuxt/utils/demoLots.test.ts:27` the demo balance test skipped a demo Token missing from the demo Lots → `test-asserts-too-little`

## Self-caught

- Three test names joined two behaviours → `compound-test-name`
- A comment said "a 5xx" where the client retries named codes → `inaccurate-comment`
- The `$fetch` stand-in did not retry the way the real client does, so read counts in tests were wrong → `stand-in-drifts-from-port`
- Every Token in the lane test was ETH, so lanes keyed by Network alone passed → `test-asserts-too-little`
- The HTTP client's own GET retry was in no doc → `undocumented-tooling-quirk`
- A test used the LINK Token's real contract address → `real-address-in-test`
- A computed was named `walletAddress` → `avoided-alias-in-names`
- The demo Lots test checked six derived booleans with `toBe(true)` → `test-asserts-too-little`
- A table test read Token names through a bare `span` → `dom-structure-query`
- Four more test names listed several behaviours → `compound-test-name`
- `localNoon` and the Lot helpers were copied into three test files → `copied-logic`
- The card and the page repeated the same query and view block → `copied-logic`
- The Token key format was written three times → `copied-logic`
- The timeline repeated the days-left wording → `copied-logic`
- Row and Lot labels repeated the same status switch → `copied-logic`
- A component read the Retry-After header from the query error's shape → `feature-envy`
- `Kind`, `look`, `built`, `BucketSums` and `end` did not say what they hold → `mysterious-name`
- A comment listed five of the client's eight retry codes → `inaccurate-comment`
- `app/AGENTS.md` said nothing about `$fetch` retrying a GET by itself → `undocumented-tooling-quirk`
- A configuration constant sat between two computeds → `script-setup-order`
- The table's footer said "coins" → `avoided-alias-in-names`
- The signed-out page did not show the dashboard's own prompt as AC-4 asks → `plan-detail-missed`
- An unreadable Retry-After header was handled but untested → `test-asserts-too-little`
- A Lot's progress bar kept the share it had on mount → `stale-ui-state`
- The open table row was keyed by position, so another Token opened when rows reordered → `stale-ui-state`
- `viewTokens` took a time-zone parameter no caller passed → `speculative-parameter`
- The README's first picture still showed the "Coming soon" badge the landing page dropped → `plan-detail-missed`
- The timeline's year label used dimmed text, too faint to read in light mode → `plan-detail-missed`
- The timeline still reserved a whole-dollar label's width once values showed cents → `inaccurate-comment`
- The card's Next up rows muted the dollar value together with the Network, unlike the design → `plan-detail-missed`
- Cents cut a Token row's Network short with an ellipsis on a phone, found only in the browser → `contract-misses-edge-case`

## Friction

- The HTTP client retries a GET once by itself, which tests that mocked `$fetch` hid until reads were counted in the browser → `undocumented-tooling-quirk`
- `$fetch.create` with a custom fetch fails type-check, so the tests build the client with `createFetch` → `undocumented-tooling-quirk`
- `vi.clearAllMocks` keeps unused once-answers, so one failing test fed the next → `undocumented-tooling-quirk`
- Timeline labels in neighbouring months overlapped, found only in the browser → `contract-misses-edge-case`
- The first clipping and motion probes queried an element the layout lacks and scanned nothing → `test-asserts-too-little`
- The cards first used the fixed dark background, so their text was unreadable in light mode → `plan-detail-missed`
- The wallet library's typed views lack the sign-message view, so Connect wallet calls the SIWE sign-in instead → `undocumented-tooling-quirk`
- The stand-in Session needed an `id` to pass type-check → `stand-in-drifts-from-port`
- A production build with `typeCheck: true` fails when the checkout path holds a space → `undocumented-tooling-quirk`
