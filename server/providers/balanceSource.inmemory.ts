import type { BalanceSource } from "./balanceSource";

/**
 * Test adapter: serves the Tokens it was seeded with for any Address, with no
 * network call and no API key. Seed it with provider-neutral `TokenDto`s.
 */
export function createInMemoryBalanceSource(tokens: TokenDto[] = []): BalanceSource {
  return {
    async listTokens() {
      return tokens.map(token => ({ ...token, tokenMetadata: { ...token.tokenMetadata } }));
    },
  };
}
