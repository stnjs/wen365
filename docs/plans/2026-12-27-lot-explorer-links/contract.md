---
title: Link each Lot to its arrival on the Network's block explorer
type: feat
status: approved
approved: 2026-12-27
issue:
---

## Goal

A person reading the holding-period tracker can click any Lot, on the dashboard card or the Holding period page, and land on the Block explorer page for that Lot's Network (Etherscan for Ethereum, and the matching explorer for each other Network) where they can see when its units arrived, so every purchase date the tracker shows can be checked at its source.

## Acceptance criteria

- **AC-1:** Each dated Lot in the answer of `GET /api/portfolio/:address/lots` names the arrival whose time is its purchase date, as that arrival's Network and transaction hash. A Lot that arrived by transfer names its own arrival. A Lot carried across Networks names the arrival of the sent Lot whose date it keeps, followed back through every earlier carry, so it names an arrival on another Network; units of a carry that are dated on arrival name the carry's own arrival. A Lot split by a send, or trimmed by the squaring with the balance, keeps its arrival. A Lot with its date unknown names none.
  - Verify: test — unit tests of the FIFO replay for a Lot that arrived by transfer, one carried from Ethereum to Base, one carried Ethereum to Base to Optimism, a carry that takes two Lots with different arrivals, the part of a carry dated on arrival, a Lot split by a send and a Lot trimmed by the squaring; a service test that the answer's dated Lots carry their arrival and a Lot with its date unknown names none; an adapter test that each transfer read from the Data provider carries its transaction hash.
- **AC-2:** The Network registry names each Network's Block explorer: Etherscan (`etherscan.io`) for Ethereum, Basescan (`basescan.org`) for Base, Arbiscan (`arbiscan.io`) for Arbitrum, Optimistic Etherscan (`optimistic.etherscan.io`) for Optimism and PolygonScan (`polygonscan.com`) for Polygon. A dated Lot's link is the transaction page (`/tx/<hash>`) on the Block explorer of the arrival's Network, so a carried Lot opens the explorer of the Network it came from. A Lot with its date unknown links to the Wallet Address's history of that Token on the Token's own Network: the Token's page filtered to the Address (`/token/<contract>?a=<Address>`), or the Address's page (`/address/<Address>`) for a Network's native Token.
  - Verify: test — unit tests of the link for a Lot that arrived by transfer on Polygon, a Lot carried from Ethereum to Base (an Etherscan link), an undated ERC-20 Lot and an undated native Lot.
- **AC-3:** Outside demo mode, every Lot line in an expanded Token row of the Holding period page is one link to its Lot's explorer page (AC-2), opened in a new tab. Following it, by click or by Enter, leaves the Token row expanded.
  - Verify: test — component test that each Lot line of an expanded row is a link with the AC-2 address, `target="_blank"` and `rel` holding `noopener`, and that clicking it does not collapse the row; manual — in Chrome, click a Lot line and press Enter on another, and see the explorer open in a new tab each time.
- **AC-4:** Outside demo mode, every "Next up" row on the dashboard's Holding-period tracker card is one link to its Lot's explorer page (AC-2), opened in a new tab. ("Next up" lists only Lots with a Long-term date ahead, so none has its date unknown.)
  - Verify: test — component test that each "Next up" row is a link with its Lot's AC-2 address, `target="_blank"` and `rel` holding `noopener`.
- **AC-5:** Each Lot link says where it goes. Its accessible name holds the Lot's amount, Token symbol and the Block explorer's name, and says it opens in a new tab. It shows a small external-link icon at every width, touch screens included; a pointer over it shows the pointer cursor and a hover background; a keyboard reaches each link in order and its focus shows a visible ring. With the colour mode switched to light in the browser, the icon, hover background and focus ring stay visible. In demo mode, whose Lots have no transactions, no Lot is a link and Lots show no icon or hover background.
  - Verify: test — component tests of the accessible name for an Etherscan and a PolygonScan link, and that demo mode renders no Lot link on the card or the page; screenshot — the card and the page in Chrome at 1440 px with one Lot hovered and another focused by keyboard, and once in light mode, with the AC-6 stand-ins.
- **AC-6:** In Chrome at 390, 768, 1024 and 1440 px wide, the card and the page show no horizontal scrolling, overlapping elements or clipped text other than Token names truncated with an ellipsis; the card keeps its height; amounts, values and days left still line up at the right edge of their column; and apart from the icon, rows keep the layout they had.
  - Verify: screenshot — the card and the page before and after at 1440 px and 390 px, with a stand-in Wallet Address and stand-in Portfolio and Lots answers served to the browser (no real sign-in and no `ALCHEMY_API_KEY`), the Lots holding a Lot that arrived by transfer, a carried Lot and a Lot with its date unknown; manual — the same check at 768 and 1024 px.
- **AC-7:** `CONTEXT.md` defines **Block explorer**, ADR-0006 lists the Block explorer among the facts the Network registry carries, ADR-0007 says a dated Lot names the arrival its date comes from, and the project's gates pass.
  - Verify: command — `pnpm format:check`, `pnpm type-check`, `pnpm lint` and `pnpm test` exit 0; manual — read `CONTEXT.md` and both ADRs.

## Out of scope

- Links from the timeline's marks, which group several Lots, from a Token whose history is too long, which has no Lots, from the assets table, or from anywhere other than Lot lines and "Next up" rows.
- Linking a carried Lot to its bridge's arrival on the Network it now sits on; that arrival's time is not the purchase date shown.
- Links in demo mode, whose Lots are made up; the demo Lots get no transactions.
- Checking that an explorer page exists or loads, choosing an explorer per person, or more than one explorer per Network.
- Any change to how Lots are dated, the FIFO replay's order, the endpoint's limit or the Lots query's retry rule.

## Amendments

<!-- After approval only. Each: `- YYYY-MM-DD — AC-n: what changed — why`. Bump `approved:` in the same commit, only on the human's explicit approval. Never edit anything above this section after approval. -->

- 2026-12-27 — AC-3: every mark of the "Upcoming long-term dates" timeline on the Holding period page is also a link to its Lot's explorer page, opened in a new tab, and a mark of several Lots opens a menu with one such link per Lot; this lifts the out-of-scope line on the timeline's marks — the human asked on review for the explorer link behind every Lot in the timeline.
- 2026-12-27 — AC-5: the icon sits after the Lot's amount and Token symbol on the dashboard card, after its dollar value in the table and after its date on the timeline, and the timeline's links and menu items meet the rest of AC-5 — the human asked on review to move the icons there.
