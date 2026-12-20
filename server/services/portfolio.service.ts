import { mapToPortfolioDto } from "@server/mappers/portfolio.mapper";
import type { BalanceSource } from "@server/providers";
import { BLACKLISTED_TOKENS } from "@server/constants/blacklistedTokens";
import { roundToTwoDecimals } from "@server/utils/formatterUtils";

// $0.50 floor: drops dust + most low-value spam airdrops. See ADR-0006.
const MIN_TOKEN_VALUE_USD = 0.5;

function isTokenBlacklisted(token: TokenDto): boolean {
  return BLACKLISTED_TOKENS.some(
    blacklistedToken =>
      blacklistedToken.address === token.tokenAddress && blacklistedToken.network === token.network,
  );
}

function getTokenKey(token: TokenDto): string {
  return `${token.network}:${token.tokenAddress || "native"}`;
}

/**
 * Deduplicates tokens by network and address, keeping the one with higher value
 */
function deduplicateTokens(tokens: TokenDto[]): TokenDto[] {
  const tokenMap = new Map<string, TokenDto>();

  for (const token of tokens) {
    const key = getTokenKey(token);
    const existing = tokenMap.get(key);

    if (!existing || token.tokenValue > existing.tokenValue) {
      tokenMap.set(key, token);
    }
  }

  return Array.from(tokenMap.values());
}

function addPercentageToTokens(tokens: TokenDto[], totalValue: number): TokenDto[] {
  if (totalValue === 0) {
    return tokens.map(token => ({ ...token, percentage: 0 }));
  }

  return tokens.map(token => ({
    ...token,
    percentage: roundToTwoDecimals((token.tokenValue / totalValue) * 100),
  }));
}

export async function getPortfolio(
  walletAddress: string,
  balances: BalanceSource,
): Promise<PortfolioDto> {
  const allTokenDtos = await balances.listTokens(walletAddress);

  const uniqueTokens = deduplicateTokens(allTokenDtos);

  const activeTokens = uniqueTokens
    .filter(token => token.tokenValue >= MIN_TOKEN_VALUE_USD && !isTokenBlacklisted(token))
    .sort((a, b) => b.tokenValue - a.tokenValue);

  const totalValue = roundToTwoDecimals(
    activeTokens.reduce((sum, token) => sum + token.tokenValue, 0),
  );

  const tokensWithPercentage = addPercentageToTokens(activeTokens, totalValue);

  return mapToPortfolioDto(totalValue, tokensWithPercentage);
}
