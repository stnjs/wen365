---
title: Holding-period tracker with FIFO lots per Token
type: feat
status: approved
approved: 2026-12-24
issue:
---

## Goal

A person connected with their Wallet sees, for every Token in their Portfolio, which Lots they hold, when each Lot was acquired and how many days remain until its Long-term date, so they know which Lots are about to cross the one-year Holding period. Dates come from the Token's transfer history on each Network and are never invented.

## Acceptance criteria

- **AC-1:** The Long-term date of a Lot is the calendar date one year after its purchase date, plus one day, read in the browser's time zone, so 15 Mar 2024 gives 16 Mar 2025 and 29 Feb 2024 gives 1 Mar 2025. Days left counts whole calendar days from today to that date; a Lot whose Long-term date is today or earlier is long-term with 0 days left. A purchase at 23:30 UTC on 31 Dec shows the next calendar date in Berlin and the same date in New York.
  - Verify: test — unit tests of the date rule with fixed `Date` and fixed time zones, including the leap-day, year-end and time-zone cases above.
- **AC-2:** Each Token's transfers replay oldest first into Lots per Token per Network under FIFO: an arrival opens a Lot, a send takes from the oldest open Lot first, and a partial send leaves the remainder of that Lot with its original purchase date. Arrivals of 10 on 1 Jan and 5 on 1 Mar followed by a send of 4 leave 6 (1 Jan) and 5 (1 Mar); a further send of 7 leaves 4 (1 Mar). Amounts stay exact for 18-decimal Tokens and a send with no known arrival never creates a negative Lot.
  - Verify: test — pure engine unit tests with the worked example, an 18-decimal amount and an over-send, expected values typed by hand.
- **AC-3:** The open Lots are squared with the live Portfolio balance of the Token. A surplus of open Lots over the balance is taken from the oldest Lots first. A shortfall appears as one Lot with its date shown as unknown and no Long-term date or days left. A difference smaller than one part in a billion of the balance is ignored.
  - Verify: test — engine unit tests for surplus, shortfall, exact match, and differences just under and just over one part in a billion.
- **AC-4:** A send on one Network that is matched with an arrival of the same Token symbol at the same Address on another Network, at most 2 hours later and between 99% and 100% of the sent amount, carries the sent Lots' purchase dates to the arrival and the Lot is labelled as carried across Networks. A match is rejected after 2 hours, when the arrival is under 99% or over 100% of the send, or when it is a different Token symbol. Each send and each arrival joins at most one match; when several arrivals qualify for one send the earliest wins. When the send took from several Lots, the carried Lots are the newest of them, oldest first, and the shortfall comes off the oldest, so a date is never earlier than the true one. An unmatched arrival opens a Lot dated on arrival and labelled arrived by transfer.
  - Verify: test — engine unit tests at the exact boundaries (2 h and 2 h 1 s, 1% and 1.01%), two competing arrivals for one send, a send spanning three Lots with a 1% shortfall, and an unmatched arrival.
- **AC-5:** The transfer history of a Token is read through a `TransferSource` port. The Alchemy adapter asks for arrivals and sends of the Address on each supported Network, for the Portfolio's Tokens only, follows `pageKey` up to 10 pages per list, and drops a transfer it receives twice. HTTP 429 is a rate-limited error, and a malformed page fails the read as `upstreamFailed("alchemy")`. When an arrivals or sends list of a Network needs more than 10 pages, every Token on that Network is reported as history too long, with no Lots and no dates. A transient failure is retried and the read then succeeds. Native-Token and internal transfers are read where the Data provider supports them. An in-memory adapter serves seeded transfers in tests, and `providersFromEvent` returns the transfer source with the balance source.
  - Verify: test — adapter tests with `$fetch` mocked (duplicate transfer, 429, malformed page, 11th page, one transient failure); `providersFromEvent` tests; `pnpm lint` exits 0 with the adapter folder still importable only where ADR-0008 allows.
- **AC-6:** `GET /api/holdings/:address` returns 401 without a Session and 403 when the Session's Wallet Address differs from the path Address. With a matching Session it returns, per Token of the live Portfolio (after the dust floor and the blocklist, and no other), the Lots with purchase time as a UTC instant or unknown, amount, today's value, how they arrived, and whether the Token's history was too long (a shortfall Lot arrived as unknown). A malformed Address is a 400. A failure reading one Network's transfers fails the whole request with the upstream error, not a partial answer.
  - Verify: test — route tests through the Nitro pipeline with in-memory sources for 400, 401, 403, a mixed Portfolio, a too-long Token and an upstream failure.
- **AC-7:** The dashboard's "Coming soon" tracker card is replaced by one row per Token sorted by the earliest Long-term date still in the future; Tokens whose dated Lots are all long-term come next, and Tokens with no dated Lot last. While loading the card shows a skeleton, on failure an error with a retry button, with no Tokens an empty message, and on an expired Session the same prompt the rest of the dashboard shows. Expanding a row lists its Lots with purchase date, amount, today's value, Long-term date and days left, or "date unknown" and "history too long" where that applies, and says "long-term" and never "tax-free". Demo mode shows demo Lots dated relative to today. The landing page and README no longer call the tracker coming soon, and "Not financial or tax advice" stays.
  - Verify: test — component tests with `Date` fixed for row order, labels, expansion and the loading, error and empty states; screenshot — the dashboard in demo mode with one row expanded, in dark mode at desktop and phone width; manual — the landing page and README wording.
- **AC-8:** `CONTEXT.md` defines **Lot**, **Holding period** and **Long-term date**; ADR-0007 records the replay-per-request design, the FIFO pool per Token per Network, the carry-across-Networks rule and its known false-match risk; `server/AGENTS.md`, `test/AGENTS.md` and the README match the new port, endpoint and demo data.
  - Verify: manual — read the documents; `pnpm format:check`, `pnpm type-check`, `pnpm lint` and `pnpm test` exit 0.

## Out of scope

- Manual purchase dates and any Supabase table or stored transfer.
- A Zerion adapter, or any second live Data provider.
- Cost basis, gains, the Freigrenze, tax amounts and any wording that says tax-free.
- Carrying dates between different Addresses (issue #5), NFTs, CSV export and alerts.
- Fetching gas fees; the balance squaring absorbs them.
- Reading transfers newest first or stopping early.
- Caching of transfer history, rebasing Tokens and any change to Snapshots.
- Guarding the carry rule against spam Tokens that copy a symbol; a match needs the arrival's Token to be in the live Portfolio, which the dust floor and blocklist already filter.

## Amendments

<!-- After approval only. Each: `- YYYY-MM-DD — AC-n: what changed — why`. Bump `approved:` in the same commit, only on the human's explicit approval. Never edit anything above this section after approval. -->

- 2026-12-20 — AC-5: beside the Portfolio's Tokens, each Network's read also asks for the contracts the known-Token list gives there for every held Token on that list; `pnpm known-tokens` writes the list from CoinGecko's top coins by market value, and a Token that only copies a listed symbol never reads them. Verify: test — a service test where a whole-balance USDC bridge to Arbitrum keeps its Ethereum purchase date and a look-alike USDC is dated on arrival, and a script test on trimmed CoinGecko answers — chosen in review, so a bridge that moves a Token's whole balance keeps its purchase dates.
- 2026-12-20 — AC-8: ADR-0007, `CONTEXT.md`, the README and `server/AGENTS.md` also describe the known-Token list, its script, and that a Token off the list still restarts after a whole-balance bridge — the same review decision.
- 2026-12-20 — AC-7: moved out of this contract, with the demo data AC-8 names, into the dashboard card's own contract for a later pull request; this one ships the endpoint, and the dashboard keeps its "Coming soon" card and the README its "next" wording until then — the human chose to land the backend first.
- 2026-12-23 — AC-1: the purchase date shown in the reader's time zone lands with the dashboard card's own contract; this pull request returns the UTC instant it is drawn from, and the date rule's unit tests stay here — the human chose to land the backend first.
- 2026-12-23 — AC-4: the "bridge" and "transfer" labels land with the dashboard card; this pull request returns each Lot's origin, which the card draws — the same split.
- 2026-12-23 — AC-6: the endpoint tests run through the booted Nitro server with the real Alchemy adapter, a real sign-in, and a test-only Nitro plugin that answers Alchemy's requests at the server's fetch in place of in-memory sources, which shows more than in-memory sources would. A signed-in caller's IP address may also read the endpoint at most 10 times a minute; the 11th read answers 503 and a `Retry-After` header, counted per server copy in memory, and reads refused with 400 or 403 do not count — the human asked for a limit on the endpoint ("yes we can limit the holdings endpoint"). Verify: test — a booted test of the 11th read, a second IP address and uncounted refusals, and limiter unit tests.
- 2026-12-23 — AC-8: the demo data moves with the dashboard card, separate from the AC-7 entry above that moved the card itself; the documents also describe the per-IP limit.
- 2026-12-24 — AC-6: the endpoint is `GET /api/portfolio/:address/lots`, not `GET /api/holdings/:address`; a caller over the per-IP limit gets 429 with `Retry-After` as its own error kind while Alchemy's rate limit stays 503; each Token also carries its balance and USD value, and a Token with too-long history has no Lots — the human chose the new path and 429 before the dashboard card, the endpoint's first caller, was built (see the Lots endpoint fixes contract).
