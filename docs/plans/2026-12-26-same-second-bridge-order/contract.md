---
title: Date same-second bridges from one Network as if each left last
type: fix
status: approved
approved: 2026-12-26
issue:
---

## Goal

A person reading their Lots never sees a bridged Lot dated earlier only because of the order in which the data lists two or more bridges of one Token that left one Network in the same second. Each such bridge carries the dates it would carry had it left last in that second: it takes the newest units of what those bridges take together, after that second's plain sends and the gas set aside. Whether the units they take from a carry that landed in that second are dated on arrival is decided once, on what the Network holds before any of those bridges takes units. So the dates no longer depend on transfer ids and err late, as ADR-0007 asks.

## Acceptance criteria

- **AC-1:** A regression test reproduces two same-second bridges carrying an early date: Base holds 2 ETH bought 1 Jan 2024; in one second Base receives 2 ETH carried from Ethereum (bought 1 Mar 2024) and bridges 1 ETH to Optimism and 2 ETH to Arbitrum, which receive them five and six minutes later. With either bridge's transfer id sorting first, Optimism holds one Lot of 1 ETH dated on its arrival with origin `transfer`; Arbitrum holds 1 ETH dated 1 Jan 2024 with origin `bridge` and 1 ETH dated on its arrival with origin `transfer`; Base keeps 1 ETH dated 1 Mar 2024 with origin `bridge`: it fails on `main` in both id orders and passes after the fix.
  - Verify: test — a `replayLots` unit test in `test/unit/utils/fifo.test.ts`, run once per id order with the expected Lots typed by hand, and run against `main`'s replay, with its failing output kept as evidence.
- **AC-2:** Without a carry in that second, each bridge carries the newest units of what the bridges take together, as much as it sent, a bridge fee still comes off its oldest units, and the Network keeps its newest Lots. Base holds four Lots of 1 ETH, bought 1 Jan, 1 Mar, 1 Jun and 1 Sep 2024, and in one second bridges 1 ETH to Optimism and 2 ETH to Arbitrum, which receive 1 ETH and 1.98 ETH. With either id sorting first, Optimism holds 1 ETH dated 1 Jun 2024; Arbitrum holds 0.98 ETH dated 1 Mar 2024 and 1 ETH dated 1 Jun 2024, all with origin `bridge`; Base keeps 1 ETH dated 1 Sep 2024 with origin `transfer`.
  - Verify: test — a `replayLots` unit test run once per id order, with the expected Lots typed by hand.
- **AC-3:** The rule holds for three bridges and when the bridges together send more than the Network's Lots hold. Base holds 1 ETH each bought 1 Jan, 1 Mar and 1 Jun 2024 and in one second bridges 1 ETH each to Optimism, Arbitrum and Ethereum: each holds one Lot of 1 ETH dated 1 Jun 2024 with origin `bridge`. Base holds only 1 ETH bought 1 Jan 2024 and in one second bridges 1 ETH each to Optimism and Arbitrum: each holds one Lot of 1 ETH dated on its arrival with origin `transfer`.
  - Verify: test — two `replayLots` unit tests, each run with the ids in listed and in reversed order, with the expected Lots typed by hand.
- **AC-4:** When the Network holds only the Lots of one carry that landed in that second, the bridges carry that carry's dates onward by the same rule. Ethereum holds 1 ETH bought 1 Jan 2024 and 2 ETH bought 1 Mar 2024 and bridges all 3 ETH to Base, which holds nothing else and in the second they land bridges 1 ETH to Optimism and 2 ETH to Arbitrum. With either id sorting first, Optimism holds one Lot of 1 ETH and Arbitrum one Lot of 2 ETH, both dated 1 Mar 2024 with origin `bridge`.
  - Verify: test — a `replayLots` unit test run once per id order, with the expected Lots typed by hand.
- **AC-5:** Gas set aside before the bridges comes off the Network's oldest units before they take together. Base holds 1 ETH each bought 1 Jan, 1 Mar and 1 Jun 2024 and in one second bridges 1 ETH each to Optimism and Arbitrum; Base's live balance is 0.99 ETH. With either id sorting first, Optimism and Arbitrum each hold 0.99 ETH dated 1 Mar 2024 and 0.01 ETH dated 1 Jun 2024 with origin `bridge`, and Base keeps 0.99 ETH dated 1 Jun 2024.
  - Verify: test — a `squaredLots` unit test run once per id order, with the expected Lots typed by hand.
- **AC-6:** Every existing test of the replay and the Lots service passes without changes, so a lone bridge, plain sends in the same second and the same-second carry rule keep their current results. If an existing test asserts a result this contract changes, the work stops for an amendment.
  - Verify: test — `test/unit/utils/fifo.test.ts` and `test/unit/services/lots.service.test.ts` pass; command — `git diff origin/main...HEAD -- test/unit/utils/fifo.test.ts test/unit/services/lots.service.test.ts` shows added lines only.
- **AC-7:** ADR-0007's FIFO bullet states the rule, including that the same-second carry check is made once, before the bridges take; its Consequences name the cost (in such a second an older date among the bridges' units can show later, or on no Lot at all, on the Networks they reach), and its consequence for a bridge sent in the second a carry lands matches. The replay's comments describe the rule.
  - Verify: manual — read ADR-0007 and the comments in `server/utils/fifo.ts` against the AC-1 to AC-5 tests.
- **AC-8:** The project's gates pass.
  - Verify: command — `pnpm format:check`, `pnpm type-check`, `pnpm lint` and `pnpm test run` exit 0.

## Out of scope

- Sends that may have left before a carry landed in the same second. The same-second onward bridge rule stays as it is: a plain send in that second still runs after the carry and can take its older units, leaving an older held Lot for a bridge. That is a separate follow-up.
- Dating onward units with the latest date some order of the second's transfers allows.
- Reading the order of transfers inside a block from the Data provider.
- The order of plain arrivals and sends, the carry-matching rule, the squaring and the amount of gas set aside.
- Changes to the dashboard's card and page; the Lots endpoint's answer, and so the dates they show, change only for histories where two or more bridges of one Token leave one Network in one second.

## Amendments

<!-- After approval only. Each: `- YYYY-MM-DD — AC-n: what changed — why`. Bump `approved:` in the same commit, only on the human's explicit approval. Never edit anything above this section after approval. -->
