---
pr: 61
path: full
---

## Contract

| AC   | Result    | Pattern |
| ---- | --------- | ------- |
| AC-1 | delivered |         |
| AC-2 | delivered |         |
| AC-3 | amended   |         |
| AC-4 | delivered |         |
| AC-5 | amended   |         |
| AC-6 | delivered |         |
| AC-7 | delivered |         |

## Added

- `README.md` says each Lot links to a Block explorer and the Lots answer names each dated Lot's transaction, and `CONTEXT.md` relates Lot, Network and Block explorer beyond the definition AC-7 asks for → `unlisted-supporting-change`
- ADR-0007's Arrivals point also records where an undated Lot links and that demo Lots link nowhere → `unlisted-supporting-change`
- each link's hash, contract and Address are URL-encoded, and its accessible name adds which page opens ("its arrival on Etherscan", "your POL transfers on PolygonScan") → `unlisted-supporting-change`
- the Data provider's transfer schema now requires `hash`, so a transfer without one fails the whole parse; no test covers that case → `unlisted-supporting-change`
- four service assertions changed from `toEqual` to `toMatchObject` so the arrival tests alone own the arrival; adding `arrival` to the expected values would have kept them strict → `unlisted-supporting-change`

## Corrections

- @coderabbitai `app/components/holdingPeriod/LotLink.vue:7` the Lot links' focus outline was 25% opaque, below 3:1 contrast in both colour modes → `unchecked-contrast`
- @coderabbitai `test/nuxt/components/holdingPeriod/HoldingPeriodCard.test.ts:189` the accessible-name tests here and in `TokenLotsTable.test.ts` read the link's text, which keeps parts hidden with `aria-hidden` → `test-asserts-too-little`
- @stnjs `app/components/holdingPeriod/LotTimeline.vue:94` the timeline's marks linked nowhere, though the ask was for every Lot to open its arrival; a mark of several Lots now opens a menu of them → `plan-detail-missed`
- @stnjs `app/components/holdingPeriod/HoldingPeriodCard.vue:94` the link icon sat after the Network on the card and after how the Lot arrived in the table, not beside the Lot's amount and dollar value → `underspecified-criterion`
- @coderabbitai (nitpick) `CONTEXT.md:75` said a carried Lot's arrival is never on the Network it sits on, though a round trip leaves it there → `inaccurate-comment`

## Self-caught

- Chainlink's real contract stood in a link test → `real-address-in-test`
- four test names each joined two behaviours → `compound-test-name`
- two card tests found links through `li a` and `findAll("li")` → `dom-structure-query`
- the part a carry takes from a split Lot had no failing test → `missing-red-evidence`
- `viewTokens`' Address had a default only tests used → `speculative-parameter`
- a Lot view's link was named `explorer`, the registry's name for the Block explorer itself; the port named the hash `hash` against the answer's `transactionHash`; `lotFrom` did not say the Lot is dated on that arrival → `mysterious-name`
- `CONTEXT.md` and ADR-0007 read as if a carried Lot linked to the Network it sits on → `inaccurate-comment`
- two component tests computed the expected link with the function under test, and one asserted `exists()` instead of the row's expanded state → `test-asserts-too-little`
- a demo check in `useLotViews` repeated what `showDemo` already rules out → `copied-logic`

## Friction

- `pnpm` is not on the shell's path, so every command ran with another local Node install's `pnpm` → `undocumented-tooling-quirk`
- `UScrollArea`'s root hides horizontal overflow, so a hover band reaching past the row needed the scroll area to reach 8 px out and the list to clip only vertically → `undocumented-tooling-quirk`
- Tailwind's `space-y-*` puts a margin on every child but the last, so a screen-reader-only last child shifted the line above it → `undocumented-tooling-quirk`
- the rest of a split Lot keeps its arrival only because `takeOldest` shrinks the Lot in place, which no test guarded until a break run passed → `unstated-invariant`
- Vue's template compiler drops a space that starts an element before an interpolation, so `<span class="sr-only"> {{ symbol }}</span>` read "2.5000ETH" until the space moved into the interpolation → `undocumented-tooling-quirk`
- break runs under the dev server leave `vite-plugin-checker`'s error overlay over the page, blocking clicks until a restart → `undocumented-tooling-quirk`
