/**
 * Port: where a Wallet's live Token balances come from (ADR-0008).
 *
 * `listTokens` returns every Token line the Data provider reports for the
 * Address, already shaped as `TokenDto` with `percentage: 0`. Policy that
 * must not differ between providers (deduplication, the dust floor, the
 * blocklist, sorting, percentages) stays in `portfolio.service.ts`.
 *
 * Failures are `DomainError`s (ADR-0004) so services and handlers treat every
 * provider alike.
 */
export interface BalanceSource {
  listTokens(walletAddress: string): Promise<TokenDto[]>;
}
