---
pr: 42
path: full
---

## Contract

| AC   | Result    | Pattern |
| ---- | --------- | ------- |
| AC-1 | delivered |         |
| AC-2 | delivered |         |
| AC-3 | delivered |         |
| AC-4 | amended   |         |
| AC-5 | delivered |         |
| AC-6 | delivered |         |
| AC-7 | delivered |         |

## Added

## Corrections

## Self-caught

- `fresh` and `mixed` in `replayLots` did not say what they held → `mysterious-name`
- `SentLots.onArrival` held an amount but read like a flag or a date → `mysterious-name`
- the `replayLots` comment and ADR-0007 placed the "holds another Lot" check at the send without saying the gas set-aside comes first → `inaccurate-comment`
- the Lots a bridge took were walked twice by index to split kept dates from units dated on arrival → `split-in-two-passes`
- the same-second carry set relied on `takeOldest` keeping a split Lot's rest as the same object, stated nowhere → `unstated-invariant`
- two bridges leaving one Network in the second a carry lands there run in transfer-id order, on `main` too; left for separate work → `unchecked-tie-order`
- two carries landing on a Network in one second counted as one, so a bridge onward kept the older carry's date; found by a later review and AC-4 amended → `contract-misses-edge-case`

## Friction

- `pnpm` was not on the shell's path and the default Node was too old for the repository → `undocumented-tooling-quirk`
- a first break of the fee rule changed nothing the tests can see, so it proved nothing until replaced → `missing-red-evidence`
- a throwaway Vitest test's `console.log` output did not show; `process.stderr` did → `undocumented-tooling-quirk`
