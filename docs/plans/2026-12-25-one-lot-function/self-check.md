---
reviewed: 17e23c0
---

## Criteria

| AC   | Status | Evidence                                                                                                                                                                                                                               |
| ---- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-1 | met    | `pnpm test:unit --run test/unit/utils/fifo.test.ts test/unit/services/lots.service.test.ts` ran, 50 pass; `git diff origin/main...HEAD -- test` adds one `squaredLots` describe and changes no existing test, so no test needed moving |
| AC-2 | met    | test `fifo.test.ts › squaredLots › dates a bridge's arrival after the gas a pool holds beyond its balance` (ran, passes); with the second replay removed it failed                                                                     |
| AC-3 | met    | test `fifo.test.ts › squaredLots › leaves nothing on the sending Network when gas took the rest of its balance` (ran, passes)                                                                                                          |
| AC-4 | met    | test `fifo.test.ts › squaredLots › returns a pool with a balance and no transfers as an unknown amount` and the `lots.service` tests (ran, pass)                                                                                       |
| AC-5 | met    | the grep for `replayLots\|surplusOver\|squareWithBalance` in `lots.service.ts` printed nothing after the comment naming `squareWithBalance` was reworded; `surplusOver` is no longer exported; the AC-1 command passes                 |
| AC-6 | met    | `pnpm format:check`, `pnpm type-check`, `pnpm lint` exit 0; `pnpm test --run` 469 pass                                                                                                                                                 |

## Gate changes

None.

## Friction

Only the AC-2 test was run red against broken code; AC-3 and AC-4 pin no separate step. The contract reviewer assumed a bridge carries the newest sent Lot's date; the replay splits a send across Lots and keeps each one's date, so the AC-2 case's expected Lots were worked out by hand instead.

## Known patterns

None found.

## Review fixes

- [Standards] `server/services/lots.service.ts` stale "first replay" wording and a comment naming `squareWithBalance` → `inaccurate-comment`
- [Standards] `server/utils/fifo.ts` repeated pool shape and `ReturnType` use, named `SquaredPool`
- [Spec] `contract.md` AC-2 wording wrong about the arrival's dates, recorded as an amendment
<!-- Appended by /wen-code-review: - [Standards|Spec] `file:line` what was wrong → `slug` -->
