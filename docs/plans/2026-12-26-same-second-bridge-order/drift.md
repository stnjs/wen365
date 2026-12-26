---
pr: 55
path: full
---

## Contract

| AC   | Result    | Pattern |
| ---- | --------- | ------- |
| AC-1 | delivered |         |
| AC-2 | delivered |         |
| AC-3 | delivered |         |
| AC-4 | delivered |         |
| AC-5 | delivered |         |
| AC-6 | delivered |         |
| AC-7 | delivered |         |
| AC-8 | delivered |         |

## Added

- units of a carry landing in the bridges' second, dated on arrival, count as the newest of the bridges' take, with a test of a carry older than the Network's own Lots and a clause in ADR-0007's FIFO bullet; no criterion named that case → `contract-misses-edge-case`
- ADR-0007's Squaring bullet says an instant's bridges set gas aside together, beyond the FIFO bullet and Consequences that AC-7 names → `unlisted-supporting-change`

## Corrections

- @coderabbitai[bot] `server/utils/fifo.ts:129` same-second bridges each carry the newest Lots of their shared take, so an arrival pool received many older Lots and `insertByDate` placed each by a linear scan; 1,000 small Lots and 10 bridges took about 3 seconds, now a binary search → `quadratic-scan`

## Self-caught

- the `TakenPart` comment said "oldest first" of one piece; it belongs on `unitsAt`, which returns the pieces in that order → `inaccurate-comment`
- the pool-at-instant key was a local of `sameInstantSteps` and the bridges' grouping needed the same key → `copied-logic`
- the first bridge of an instant took for all of that pool's bridges, relying on the steps and kind rank keeping them together, stated nowhere → `unstated-invariant`
- the first same-second bridge test spelled out Base's options inline although the shared `onBase` was added for these tests → `copied-logic`
- with a carry older than the Network's own Lots landing in the bridges' second, each bridge's newest share skipped the carry's units and carried an older own date; found by a review before the PR opened → `contract-misses-edge-case`

## Friction

- the test helper's sequential ids (`t9`, `t10`) sort as strings, so swapping two sends' creation order does not reliably swap their id order; the new tests set explicit ids → `undocumented-tooling-quirk`
- `pnpm` was not on the shell's path and the default Node was too old for the repository → `undocumented-tooling-quirk`
- every criterion after AC-1 passed on its first run, so their red evidence came from running them against `main`'s replay and against deliberate breaks → `missing-red-evidence`
