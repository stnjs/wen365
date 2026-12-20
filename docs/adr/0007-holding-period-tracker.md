# 0007. Holding-period tracker: FIFO Lots replayed per request

- **Status:** accepted
- **Date:** 2026-12-20

## Context

The dashboard shows, for each **Token** in the **Portfolio**, the **Lots** a Wallet holds and the days left until each Lot's **Long-term date**. The Data provider ([ADR-0008](./0008-data-provider-ports.md)) gives transfer history, not purchases: an arrival can be a trade, a plain transfer or units carried over a bridge, and gas fees, rebasing growth and some contract-paid ETH (internal transfers on Arbitrum, Optimism and Base) never appear. A wrong date is worse than no date: a Lot shown long-term too early misleads the person reading it.

Germany (§23 EStG with §§187–188 BGB) and the US (IRS Publication 544) both count the holding period from the day after purchase, so a Lot becomes long-term the day after its anniversary. German guidance (BMF letter of 6 Mar 2025) and US rules (Treas. Reg. §1.1012-1(j)) both allow first-in-first-out per wallet.

## Decision

We compute Lots on each request from the whole transfer history and store nothing.

- **Port.** A `TransferSource` (`server/providers/transferSource.ts`) returns arrivals and sends of the Address: native transfers on every Network and ERC-20 transfers of the Portfolio's Tokens. The Alchemy adapter makes two `alchemy_getAssetTransfers` calls per Network (arrivals and sends, 1,000 transfers a page, two calls in flight), drops repeats and transfers to oneself, and caps each list at 10 pages. A Network over the cap marks each of its Tokens "history too long", with no Lots and no dates.
- **FIFO.** One pool per Token per Network. Transfers replay oldest first: an arrival opens a Lot, a send takes from the oldest Lot and a partial send splits it. A send beyond every known arrival takes what there is. Amounts are integer raw units.
- **Origins.** An arrival matched with a send on another Network is carried across Networks (below); every other arrival, a swap's included, is a transfer, dated on arrival.
- **Carrying across Networks.** A send is matched with the earliest arrival of the same Token symbol at the same Address on another Network, at most 2 hours later and between 99% and 100% of the amount. The arrival keeps the newest of the sent Lots' purchase dates; the shortfall comes off the oldest, so a carried date is never earlier than the true one. A wrong match (an unrelated arrival of the same symbol and amount in the window) shows dates that are too early; the Lot is labelled "carried across Networks" so a person can see where the date came from. Moves between different Addresses are not carried.
- **Squaring.** Open Lots are squared with the live Portfolio balance. A surplus comes off the oldest Lots (fees and sends the history misses); a shortfall shows as one Lot with its date unknown, never an invented date. A difference under one part in a billion of the balance is the balance's float rounding and is ignored.
- **Dates.** `shared/utils/holdingPeriod.ts` holds the rule as a table keyed by purchase date: one year plus one day, with 29 Feb rolling to 28 Feb before the extra day. The browser applies it in its own time zone and counts whole calendar days.
- **Endpoint and wording.** `GET /api/holdings/:address` is bound to the Session like the Portfolio route (the path keeps the plan's name, though **Portfolio** is the domain term for the live view). The dashboard says "long-term" and never "tax-free": the rule differs by country and a German reform draft would end it for coins bought from 2027.

## Consequences

- **Positive**: Nothing is stored, so there is no schema, migration or stale cache; a fix to the replay applies to every Wallet at once.
- **Positive**: Dates err late, not early, except for a false carry match, which is labelled.
- **Negative**: Each load costs about 11 Alchemy calls (roughly 1,560 compute units); TanStack Query keeps the answer for 10 minutes. Wallets with more than 10,000 transfers in one list on a Network see "history too long" there.
- **Negative**: Exchange purchases show their withdrawal date, swaps and moves between own Addresses restart the clock, and units the data cannot explain (gas, internal ETH where Alchemy has no internal transfers, WETH wraps logged as deposits) show as date unknown.
- **Neutral**: Manual purchase dates, storing transfers, multi-Address carrying and a second Data provider are later changes behind the same port.
