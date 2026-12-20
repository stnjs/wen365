import type { AlchemyToken } from "./schemas";
import { calculateTokenValue, convertTokenBalanceToNumber } from "@server/utils/blockchainUtils";
import { roundToTwoDecimals } from "@server/utils/formatterUtils";

/**
 * Convert token balance to number from AlchemyToken object
 * Convenience wrapper for backwards compatibility
 * @param token - Alchemy token object
 * @returns Token balance as decimal number
 */
export function convertTokenBalanceToNumberFromToken(token: AlchemyToken): number {
  return convertTokenBalanceToNumber(token.tokenBalance, token.tokenMetadata.decimals);
}

/**
 * Calculate USD value of a token from AlchemyToken object
 * Convenience wrapper for backwards compatibility
 * @param token - Alchemy token object
 * @returns Token value in USD (0 on error)
 */
export function calculateTokenUsdValue(token: AlchemyToken): number {
  return calculateTokenValue(token.tokenBalance, token.tokenMetadata.decimals, token.tokenPrices);
}

/**
 * Calculates the total USD value of all tokens in the portfolio
 * @param assets - Array of Alchemy token objects
 * @returns The total USD value of all tokens (rounded to 2 decimals)
 */
export function calculatePortfolioTotalValue(assets: AlchemyToken[]): number {
  const totalValue = assets.reduce((acc, asset) => {
    const tokenValue = calculateTokenUsdValue(asset);
    return acc + tokenValue;
  }, 0);
  return roundToTwoDecimals(totalValue);
}
