---
title: Put the Lot calculation behind one function
type: refactor
status: approved
approved: 2026-12-25
issue:
---

## Goal

The steps that turn a transfer history and one balance map into each pool's squared Lots and unknown amount sit behind one exported function in `server/utils/fifo.ts`, so no caller can feed the surplus and the squaring balances read at different moments. The unknown amount is the units a pool's balance holds beyond its Lots, shown as the Lot with an unknown date. `getLots` keeps the Portfolio and history reads, the second read and the mapping to the Lots DTO. What a person gets from the Lots endpoint does not change.

## Acceptance criteria

- **AC-1:** Existing tests pass without modification, except where a test calls a function whose interface this change moves: such a test is moved to the new interface with its history and expected Lots unchanged.
  - Verify: command — `pnpm test:unit test/unit/utils/fifo.test.ts test/unit/services/lots.service.test.ts` exits 0, and `git diff origin/main...HEAD -- test` changes only added tests plus tests of moved functions; the self-check lists each moved test with its old and new location and confirms its history and expected Lots are identical.
- **AC-2:** One exported function takes the transfers and one balance map (raw units per pool) and returns, for each pool with Lots or a balance, its squared Lots and unknown amount. A pool missing from the map counts as balance 0. A pool left with no Lots and no unknown amount may be absent from the answer. Gas the history misses never makes a bridged Lot's date earlier and is not left as a Lot on the sending Network.
  - Verify: test — a unit test of the new function in `test/unit/utils/fifo.test.ts`: 1 ETH bought in January and 1 ETH in February on one Network, 1 ETH bridged to another, the sending Network's balance 63/64 ETH; the arrival is dated February. The test is run once with the second replay removed to show it fails (it dates the arrival January).
- **AC-3:** A bridge of a Token's whole balance where the sending Network's balance is 0 (1 ETH bought in one Lot, 63/64 ETH bridged, the rest gas) arrives as 63/64 ETH with the Lot's purchase date and origin `bridge`; the sending Network has no Lot and no unknown amount.
  - Verify: test — the new function's test with the history and balances typed by hand, expected Lots typed by hand.
- **AC-4:** A pool with a balance and no transfers returns no Lots and an unknown amount equal to the balance, as `getLots` answers today.
  - Verify: test — a case in the new function's test, and the existing `lots.service` tests passing.
- **AC-5:** Outside `server/utils/fifo.ts`, the surplus step is not callable, and `getLots` calls none of `replayLots`, `surplusOver` or `squareWithBalance`, so only the one function mixes a history with a balance map. `replayLots` and `squareWithBalance` stay exported for their own tests. The Lots endpoint answers every existing test case identically.
  - Verify: command — `grep -nE "replayLots|surplusOver|squareWithBalance" server/services/lots.service.ts` prints nothing, `grep -n "export function surplusOver" server/utils/fifo.ts` prints nothing, and the AC-1 command exits 0.
- **AC-6:** The project's gates pass.
  - Verify: command — `pnpm format:check`, `pnpm type-check`, `pnpm lint` and `pnpm test run` exit 0.

## Out of scope

- Any change of behaviour: the replay, surplus, squaring, dust and race-window rules stay as they are.
- The second balance read and `lowerBalances`; they stay in `getLots`.
- The owner check, the 429 and the Lots path and type changes, which are separate changes.

## Amendments

<!-- After approval only. Each: `- YYYY-MM-DD — AC-n: what changed — why`. Bump `approved:` in the same commit, only on the human's explicit approval. Never edit anything above this section after approval. -->

- 2026-12-25 — AC-2: the arrival is 63/64 ETH dated January and 1/64 ETH dated February, both origin `bridge`, not 1 ETH dated February; without the second replay it is 1 ETH dated January — a send is split across Lots and each part keeps its date; the first wording was a wrong assumption
- 2026-12-25 — AC-5: the grep also matches an old comment naming `squareWithBalance`, which the change rewords, so it still prints nothing — evidence only, no scope change
