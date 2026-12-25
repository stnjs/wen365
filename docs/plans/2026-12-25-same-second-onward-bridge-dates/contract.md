---
title: Date a same-second onward bridge on arrival when its Network held other Lots
type: fix
status: approved
approved: 2026-12-25
issue:
---

## Goal

A person reading their Lots never sees a bridged Lot carry a date from a carry that may have arrived after the bridge left. When a bridge leaves a Network in the same second a carry arrives there and, after that second's other sends, the Network still holds any Lot not carried in that second, every unit the bridge takes from Lots carried in that second is dated on its arrival, even if the bridge also takes all of those other Lots. Otherwise the carried purchase dates travel onward.

## Acceptance criteria

- **AC-1:** A regression test reproduces a same-second onward bridge carrying an early date: Base holds 1 ETH bought 1 Mar 2024; in one second Base receives 2 ETH carried from Ethereum (bought 1 Jan 2024), sends 0.5 ETH and bridges 1 ETH to Optimism, which receives 1 ETH five minutes later. Optimism's 1 ETH is one Lot dated on its arrival with origin `transfer`, not 1 Jan 2024 with origin `bridge`: it fails before the fix and passes after.
  - Verify: test — a `replayLots` unit test in `test/unit/utils/fifo.test.ts` with the expected Lots typed by hand, run once against `main`'s replay to show it fails.
- **AC-2:** The Network that received the carry keeps the Lots that date it later: in AC-1's history Base keeps 0.5 ETH dated 1 Jan 2024 with origin `bridge` and 1 ETH dated 1 Mar 2024 with origin `transfer`.
  - Verify: test — the AC-1 test also asserts Base's Lots.
- **AC-3:** When the bridge takes both Lots the Network already held and Lots carried in that second, only the carried-in part is dated on arrival, and a bridge fee's shortfall comes off the units with the oldest purchase date. Base holds 1 ETH bought 1 Jan 2024, receives 2 ETH carried from Ethereum (bought 1 Mar 2024) and in the same second bridges 2 ETH to Optimism, which receives 1.98 ETH five minutes later: Optimism holds 0.98 ETH dated 1 Jan 2024 with origin `bridge` and 1 ETH dated on that arrival with origin `transfer`.
  - Verify: test — a `replayLots` unit test with the expected Lots typed by hand.
- **AC-4:** A bridge onward keeps the carried purchase dates when, after that second's other sends, the Network holds only Lots carried in that second. 1 ETH bought 1 Jan 2024 and bridged Ethereum → Base → Optimism → Arbitrum within one second, with nothing else held on Base or Optimism, arrives on Arbitrum dated 1 Jan 2024 with origin `bridge`. A Network whose other Lots that second's other send takes first still carries the carried date onward, as the existing test `carries the newer Lot onward when a two-hop bridge shares a block with another send` shows. Every existing test of the replay and the Lots service passes without changes.
  - Verify: test — a three-hop `replayLots` unit test, and `test/unit/utils/fifo.test.ts` and `test/unit/services/lots.service.test.ts` passing; command — `git diff origin/main -- test/unit/utils/fifo.test.ts test/unit/services/lots.service.test.ts` shows added lines only.
- **AC-5:** The Lots service answers AC-1's history with Optimism's Lot dated on its arrival with origin `transfer`, also when Base's Portfolio balance is 1/64 ETH below what the replay holds there (gas the history misses).
  - Verify: test — a `getLots` case in `test/unit/services/lots.service.test.ts` with in-memory sources.
- **AC-6:** ADR-0007 states the rule in its FIFO bullet; its Consequences no longer list a same-second onward bridge as a case where a date can be early and name the rule's cost: a carried date that was right is dated on arrival whenever the Network held another Lot. The replay's comments in `server/utils/fifo.ts` match the behaviour.
  - Verify: manual — read ADR-0007 and the replay's comments against the AC-1 to AC-5 tests.
- **AC-7:** The project's gates pass.
  - Verify: command — `pnpm format:check`, `pnpm type-check`, `pnpm lint` and `pnpm test run` exit 0.

## Out of scope

- Dating the onward units with the dates of the Lots the Network held, the latest date some order of the second's transfers allows; that needs comparing amounts across every order, and dating on arrival already errs late.
- Reading the order of transfers inside a block from the Data provider.
- Changing the order of plain arrivals and sends within one second, the carry-matching rule, the squaring or the gas set-aside.
- Putting the replay, surplus and squaring steps behind one function.
- The dashboard card and any change on screen; the Lots endpoint's answer changes only for histories like the ones above.
- Code changes for three earlier review findings, which current code already meets: the route tests' layer (the booted Nitro server, per the approved AC-6 amendment of the holding-period contract), the order of a same-second chain of carries, and a same-second two-way cycle.

## Amendments

<!-- After approval only. Each: `- YYYY-MM-DD — AC-n: what changed — why`. Bump `approved:` in the same commit, only on the human's explicit approval. Never edit anything above this section after approval. -->

- 2026-12-25 — AC-4: a Lot that a second carry opened in that second counts as another Lot, so the carried dates travel onward only when the Network holds the Lots of a single carry of that second. Verify adds a `replayLots` test: Ethereum (bought 1 Jan 2024) and Arbitrum (bought 1 Mar 2024) each carry 1 ETH to Base in one second, Base bridges 1 ETH to Optimism in that second, and Optimism holds one Lot dated on its arrival with origin `transfer` — a review found two carries in one second still passed the January date onward, against the Goal's first sentence.
