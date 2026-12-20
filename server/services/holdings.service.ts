import { parseUnits } from "viem";
import type { BalanceSource, TransferSource } from "@server/providers";
import { getPortfolio } from "@server/services/portfolio.service";
import { mapToLotDto, mapToUnknownLotDto } from "@server/mappers/holdings.mapper";
import { poolKey, replayLots, squareWithBalance, type Lot } from "@server/utils/fifo";

// Same fallback the Portfolio uses when a Token reports no decimals.
const DEFAULT_DECIMALS = 18;

/**
 * The Portfolio balance in raw units. It is a float, so it is only exact to
 * about 15 digits; `squareWithBalance` ignores differences that small.
 */
function balanceUnits(balance: number, decimals: number): bigint {
  // toFixed switches to exponent notation from 1e21 up.
  if (balance >= 1e21) return BigInt(Math.round(balance)) * 10n ** BigInt(decimals);
  return parseUnits(balance.toFixed(Math.min(decimals, 100)), decimals);
}

function tokenHoldings(
  token: TokenDto,
  pools: Map<string, Lot[]>,
  truncated: ReadonlySet<NetworkId>,
): TokenHoldingsDto {
  const base = {
    network: token.network,
    tokenAddress: token.tokenAddress,
    tokenMetadata: token.tokenMetadata,
    tokenPrice: token.tokenPrice,
  };
  if (truncated.has(token.network)) return { ...base, historyTooLong: true, lots: [] };

  const decimals = token.tokenMetadata.decimals ?? DEFAULT_DECIMALS;
  const open = pools.get(poolKey(token.network, token.tokenAddress)) ?? [];
  const squared = squareWithBalance(open, balanceUnits(token.tokenBalance, decimals));
  const lots = squared.lots.map(lot => mapToLotDto(lot, decimals, token.tokenPrice));
  if (squared.unknownAmount > 0n) {
    lots.push(mapToUnknownLotDto(squared.unknownAmount, decimals, token.tokenPrice));
  }
  return { ...base, historyTooLong: false, lots };
}

/**
 * Lots of every Token in the live Portfolio (after the dust floor and the
 * blocklist), replayed from transfer history on each request and squared
 * with today's balance. Nothing is stored (ADR-0007).
 */
export async function getHoldings(
  walletAddress: string,
  balances: BalanceSource,
  transfers: TransferSource,
): Promise<HoldingsDto> {
  const portfolio = await getPortfolio(walletAddress, balances);
  const history = await transfers.listTransfers(
    walletAddress,
    portfolio.tokens.map(t => ({ network: t.network, tokenAddress: t.tokenAddress })),
  );
  const pools = replayLots(history.transfers);
  const truncated = new Set(history.truncatedNetworks);
  return { tokens: portfolio.tokens.map(token => tokenHoldings(token, pools, truncated)) };
}
