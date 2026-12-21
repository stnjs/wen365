import { parseUnits } from "viem";
import { NETWORKS } from "#shared/config/networks";
import { KNOWN_TOKENS, type KnownToken } from "@server/constants/knownTokens";
import type { BalanceSource, TokenRef, TransferSource } from "@server/providers";
import { getPortfolio } from "@server/services/portfolio.service";
import { mapToLotDto } from "@server/mappers/lot.mapper";
import { poolKey, replayLots, squareWithBalance, surplusOver, type Lot } from "@server/utils/fifo";

// Same fallback the Portfolio uses when a Token reports no decimals.
const DEFAULT_DECIMALS = 18;

const KNOWN_BY_CONTRACT = new Map<string, KnownToken>(
  KNOWN_TOKENS.flatMap(known =>
    NETWORKS.flatMap(({ alchemySlug: network }) => {
      const contract = known.contracts[network];
      return contract ? [[poolKey(network, contract), known] as const] : [];
    }),
  ),
);

/**
 * The held Tokens plus, for each one on the known-Token list, its contracts on
 * the other Networks. A bridge of a Token's whole balance leaves nothing held
 * where it left, yet its send there carries the Lots' dates (ADR-0007). Only
 * the listed contract is read, never another Token sharing its symbol.
 */
function tokensToRead(held: readonly TokenRef[]): TokenRef[] {
  const refs = new Map(held.map(ref => [poolKey(ref.network, ref.tokenAddress), ref]));
  for (const ref of held) {
    const known = ref.tokenAddress
      ? KNOWN_BY_CONTRACT.get(poolKey(ref.network, ref.tokenAddress))
      : undefined;
    if (!known) continue;
    for (const { alchemySlug: network } of NETWORKS) {
      const tokenAddress = known.contracts[network];
      if (tokenAddress) refs.set(poolKey(network, tokenAddress), { network, tokenAddress });
    }
  }
  return [...refs.values()];
}

/**
 * The Portfolio balance in raw units. It is a float, so it is only exact to
 * about 15 digits; `squareWithBalance` ignores differences that small.
 */
function balanceUnits(balance: number, decimals: number): bigint {
  // toFixed switches to exponent notation from 1e21 up.
  if (balance >= 1e21) return BigInt(Math.round(balance)) * 10n ** BigInt(decimals);
  return parseUnits(balance.toFixed(Math.min(decimals, 100)), decimals);
}

const decimalsOf = (token: TokenDto) => token.tokenMetadata.decimals ?? DEFAULT_DECIMALS;

/**
 * Per pool, the units the replay holds beyond today's balance: gas paid in
 * the native Token, mostly, which the history never shows. A pool of a Token
 * outside the Portfolio counts as holding nothing, so dust there only makes
 * carried dates later.
 */
function unexplainedUnits(
  pools: Map<string, Lot[]>,
  tokens: readonly TokenDto[],
): Map<string, bigint> {
  const balances = new Map(
    tokens.map(token => [
      poolKey(token.network, token.tokenAddress),
      balanceUnits(token.tokenBalance, decimalsOf(token)),
    ]),
  );
  const unexplained = new Map<string, bigint>();
  for (const [key, lots] of pools) {
    const surplus = surplusOver(lots, balances.get(key) ?? 0n);
    if (surplus > 0n) unexplained.set(key, surplus);
  }
  return unexplained;
}

function tokenLots(
  token: TokenDto,
  pools: Map<string, Lot[]>,
  truncated: ReadonlySet<NetworkId>,
): TokenLotsDto {
  const base = {
    network: token.network,
    tokenAddress: token.tokenAddress,
    tokenMetadata: token.tokenMetadata,
    tokenPrice: token.tokenPrice,
  };
  if (truncated.has(token.network)) return { ...base, historyTooLong: true, lots: [] };

  const decimals = decimalsOf(token);
  const open = pools.get(poolKey(token.network, token.tokenAddress)) ?? [];
  const squared = squareWithBalance(open, balanceUnits(token.tokenBalance, decimals));
  const lots = squared.lots.map(lot => mapToLotDto(lot, decimals, token.tokenPrice));
  if (squared.unknownAmount > 0n) {
    lots.push(mapToLotDto({ amount: squared.unknownAmount }, decimals, token.tokenPrice));
  }
  return { ...base, historyTooLong: false, lots };
}

/**
 * Lots of every Token in the live Portfolio (after the dust floor and the
 * blocklist), replayed from transfer history on each request and squared
 * with today's balance. Nothing is stored (ADR-0007). The first replay only
 * finds each pool's unexplained units, which the second keeps out of what a
 * bridge carries.
 */
export async function getLots(
  walletAddress: string,
  balances: BalanceSource,
  transfers: TransferSource,
): Promise<LotsDto> {
  const portfolio = await getPortfolio(walletAddress, balances);
  const history = await transfers.listTransfers(
    walletAddress,
    tokensToRead(portfolio.tokens.map(t => ({ network: t.network, tokenAddress: t.tokenAddress }))),
  );
  const unexplained = unexplainedUnits(replayLots(history.transfers), portfolio.tokens);
  const pools = replayLots(history.transfers, unexplained);
  const truncated = new Set(history.truncatedNetworks);
  return { tokens: portfolio.tokens.map(token => tokenLots(token, pools, truncated)) };
}
