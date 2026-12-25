---
reviewed: 742b1f1
---

## Criteria

| AC   | Status | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ---- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-1 | met    | test `test/unit/utils/fifo.test.ts › replayLots across Networks › dates on arrival what a same-second onward bridge takes from the carry` (ran, passes): Optimism holds one Lot of 1 ETH dated 2024-09-01T12:05:00Z with origin `transfer`. With `main`'s `server/utils/fifo.ts` it fails, receiving 2024-01-01 with origin `bridge` (`break-main-replay-742b1f1.txt`, kept in the task's evidence folder, not the repository).                                                                                                                                                                                              |
| AC-2 | met    | the same test asserts Base's Lots: 0.5 ETH dated 2024-01-01 with origin `bridge`, then 1 ETH dated 2024-03-01 with origin `transfer` (ran, passes).                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| AC-3 | met    | test `test/unit/utils/fifo.test.ts › replayLots across Networks › keeps the held Lot's date for the part of a same-second onward bridge it covers` (ran, passes): Optimism holds 0.98 ETH dated 2024-01-01 with origin `bridge` and 1 ETH dated 2024-09-01T12:05:00Z with origin `transfer`. Dating the whole bridge on arrival fails it (`break-date-whole-bridge-on-arrival-742b1f1.txt`), and so does taking the fee off the units dated on arrival (`break-fee-off-on-arrival-units-742b1f1.txt`).                                                                                                                       |
| AC-4 | met    | test `test/unit/utils/fifo.test.ts › replayLots across Networks › carries the date through three hops within one second when no hop held anything else` (ran, passes): Arbitrum holds 1 ETH dated 2024-01-01 with origin `bridge`. Treating any held Lot as another Lot fails it and the existing `carries the newer Lot onward when a two-hop bridge shares a block with another send` (`break-ignore-held-nothing-else-742b1f1.txt`). `git diff --numstat origin/main -- test/unit/utils/fifo.test.ts test/unit/services/lots.service.test.ts` shows 57 and 37 added lines, 0 removed; both files pass in full (46 tests). |
| AC-5 | met    | test `test/unit/services/lots.service.test.ts › getLots › dates on arrival what a same-second onward bridge takes from a carry` (ran, passes) with in-memory sources and Base's balance at 1.484375 ETH, 1/64 ETH below the replay: Optimism's Lot is 1 ETH dated 2024-09-01T12:05:00Z with origin `transfer` and value 2000. It fails with `main`'s replay (`break-main-replay-742b1f1.txt`). The same history with Base's exact balance is covered at the replay level by the AC-1 test.                                                                                                                                   |
| AC-6 | met    | Read ADR-0007 against the AC-1 to AC-5 tests: the FIFO bullet states the rule, including that the gas set aside before the bridge comes first; Positive Consequences no longer list a same-second onward bridge as a case that can date early; a Negative consequence names the cost (a right carried date is dated on arrival when the Network held another Lot). The `replayLots` comment in `server/utils/fifo.ts` and the `carriedLots` comment state the same rule and the fee order.                                                                                                                                   |
| AC-7 | met    | `pnpm format:check`, `pnpm lint`, `pnpm type-check` and `pnpm test run` exit 0 at 742b1f1; the test run passed 45 files and 461 tests (`gate-742b1f1.txt`). The new tests and the existing two-hop test passed ten rounds in a row, 5 of 5 each (`ten-rounds-742b1f1.txt`).                                                                                                                                                                                                                                                                                                                                                  |

## Gate changes

None.

## Friction

- `pnpm` was not on the shell's path and the default Node was too old for the repository; every command ran through a local `npx pnpm` shim on Node 26.
- A first attempt to break the fee rule changed nothing the tests can see (it moved units dated on arrival to the front, where the fee never reaches them); the second break, taking the fee off those units, failed the AC-3 test as intended.
- A throwaway replay test's `console.log` output did not show in the Vitest run; writing to `process.stderr` did.

## Known patterns

- `mysterious-name`: 1 found and fixed (`fresh` and `mixed` in `replayLots` renamed `carriedNow` and `holdsOther`).
- `inaccurate-comment`: 1 found and fixed (the `replayLots` comment and ADR-0007 placed the "holds another Lot" check at the send without saying the gas set-aside comes first).
- `contract-misses-edge-case`: None found. One case checked: when the gas set aside before the bridge takes the Network's own Lot, the Network no longer holds it, so the carried dates travel onward, as the Goal's "still holds" reads; ADR-0007 now says so.
- `unchecked-tie-order`: 1 seen outside this change, left for separate work: two bridges leaving one Network in the second a carry lands there run in transfer-id order, on `main` too, so the smaller one can keep the Network's older date.

## Review fixes

- [Standards] `server/utils/fifo.ts:307` the Lots a bridge took were walked twice by index to split kept dates from units dated on arrival; now one pass
- [Standards] `server/utils/fifo.ts:134` `SentLots.onArrival` held an amount but read like a flag or date; renamed `datedOnArrival` → `mysterious-name`
- [Standards] `server/utils/fifo.ts:289` the same-second carry set relies on `takeOldest` keeping a split Lot's rest as the same object; the comment now says so
