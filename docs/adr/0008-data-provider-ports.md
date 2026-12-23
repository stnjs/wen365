# 0008. Data providers behind ports

- **Status:** accepted
- **Date:** 2026-12-20

## Context

`portfolio.service.ts` called Alchemy directly: the HTTP request, pagination, Zod parsing and native-token enrichment sat in the same file as the dust floor, blocklist and percentages. `createSnapshot` and the CRON handler threaded an Alchemy API key through to it. Swapping or adding a **Data provider** (for example Zerion) would have meant editing business logic and every caller, and services could not be tested without mocking `$fetch`.

[ADR-0005](./0005-repository-pattern-for-persistence.md) already solved the same problem for persistence. [ADR-0003](./0003-dto-contracts-at-client-server-boundary.md) keeps provider-shaped types off the client, and [ADR-0004](./0004-domain-error-taxonomy.md) fixes how upstream failures surface. [ADR-0006](./0006-shared-network-registry.md) keeps one registry of **Networks**, but its single `alchemySlug` field assumes one provider.

## Decision

We apply ADR-0005's ports-and-adapters shape to Data providers.

- `BalanceSource` (`server/providers/balanceSource.ts`) is the **Balance source** port: `listTokens(address)` returns `TokenDto[]`. Services (`getPortfolio`, `createSnapshot`) take a `BalanceSource` and never see an API key or an H3Event.
- The Alchemy adapter lives in `server/providers/alchemy/`: the tokens-by-address calls, pagination, Zod schemas, native-token enrichment and Alchemy-token helpers. The response types move there from `server/types/alchemy.ts`, which ADR-0003 named as their home; the "never reach the client" rule is unchanged.
- `createInMemoryBalanceSource(tokens)` is the test adapter, as the in-memory repos are.
- Policy that must not differ between providers (deduplication, the $0.50 floor, the blocklist, sorting, percentages) stays in `portfolio.service.ts`.
- `providersFromEvent(event)` sits beside `reposFromEvent`, reads the `dataProvider` runtime setting (env `NUXT_DATA_PROVIDER`, default `alchemy`) and builds the adapters at the HTTP edge. An unknown value is an `internal` error.
- Each Network in the registry carries `providerSlugs`, one slug per Data provider. `alchemySlug` stays as the registry key and `NetworkId`, and equals `providerSlugs.alchemy`.
- An ESLint `no-restricted-imports` rule allows imports of the Alchemy adapter only inside its own folder and in `providersFromEvent`; tests are outside the rule's file set.

## Consequences

- **Positive**: A new provider is one adapter, one `providersFromEvent` case, one `providerSlugs` key.
- **Positive**: Services test with `createInMemoryBalanceSource` and need no `$fetch` mock; adapter behaviour (429, malformed pages, page cap, retry) is tested once in the adapter.
- **Positive**: Portfolio and Snapshot output are unchanged, pinned by a test on recorded pages.
- **Negative**: One more indirection, and a provider key per Network to keep in sync in the registry.
- **Neutral**: Further ports follow the same shape; `TransferSource` for transfer history was the first ([ADR-0007](./0007-holding-period-tracker.md)).
