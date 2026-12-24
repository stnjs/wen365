import { formatUnits, parseUnits } from "viem";
import { NETWORKS } from "#shared/config/networks";
import { KNOWN_TOKENS, type KnownToken } from "@server/constants/knownTokens";
import type { BalanceSource, TokenRef, TransferSource } from "@server/providers";
import { getPortfolio } from "@server/services/portfolio.service";
import { roundToTwoDecimals } from "@server/utils/formatterUtils";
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

// A transfer newer than this, measured from the first balance read, may have
// landed between that read and the history read. The hour leaves room for the
// balance read lagging the chain and for block clocks running behind.
const RACE_WINDOW_MS = 60 * 60 * 1000;

function balancesByPool(tokens: readonly TokenDto[]): Map<string, bigint> {
  return new Map(
    tokens.map(token => [
      poolKey(token.network, token.tokenAddress),
      balanceUnits(token.tokenBalance, decimalsOf(token)),
    ]),
  );
}

/** Per pool, the lower of two balance reads; a pool missing from a read holds nothing. */
function lowerBalances(
  first: Map<string, bigint>,
  second: Map<string, bigint>,
): Map<string, bigint> {
  return new Map(
    [...first].map(([key, units]) => {
      const later = second.get(key) ?? 0n;
      return [key, later < units ? later : units];
    }),
  );
}

/**
 * Per pool, the units the replay holds beyond the balance: gas paid in the
 * native Token, mostly, which the history never shows. A pool of a Token
 * outside the Portfolio counts as holding nothing, so dust there only makes
 * carried dates later.
 */
function unexplainedUnits(
  pools: Map<string, Lot[]>,
  balances: Map<string, bigint>,
): Map<string, bigint> {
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
  balances: Map<string, bigint>,
  truncated: ReadonlySet<NetworkId>,
): TokenLotsDto {
  const decimals = decimalsOf(token);
  const key = poolKey(token.network, token.tokenAddress);
  const units = balances.get(key) ?? 0n;
  // The Portfolio's own figures unless the second read lowered the balance.
  const lowered = units !== balanceUnits(token.tokenBalance, decimals);
  const tokenBalance = lowered
    ? Number.parseFloat(formatUnits(units, decimals))
    : token.tokenBalance;
  const base = {
    network: token.network,
    tokenAddress: token.tokenAddress,
    tokenMetadata: token.tokenMetadata,
    tokenPrice: token.tokenPrice,
    tokenBalance,
    tokenValue: lowered ? roundToTwoDecimals(tokenBalance * token.tokenPrice) : token.tokenValue,
  };
  if (truncated.has(token.network)) return { ...base, historyTooLong: true };

  const squared = squareWithBalance(pools.get(key) ?? [], units);
  const lots: LotDto[] = squared.lots.map(lot => mapToLotDto(lot, decimals, token.tokenPrice));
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
 *
 * The Portfolio is read before the history because it names the Tokens to
 * read. A send landing between the two reads is in the history but not the
 * balance, and would hide gas from the first replay, so the bridge would
 * carry an earlier date. When the history holds a transfer that recent, the
 * Portfolio is read again, and both the first replay and the squaring use the
 * lower balance of each pool. One change between the reads can then only make
 * dates later; a Token missing from the second read squares to no Lots.
 */
export async function getLots(
  walletAddress: string,
  balances: BalanceSource,
  transfers: TransferSource,
): Promise<LotsDto> {
  const firstReadAt = Date.now();
  const portfolio = await getPortfolio(walletAddress, balances);
  const history = await transfers.listTransfers(
    walletAddress,
    tokensToRead(portfolio.tokens.map(t => ({ network: t.network, tokenAddress: t.tokenAddress }))),
  );
  let held = balancesByPool(portfolio.tokens);
  if (history.transfers.some(t => Date.parse(t.timestamp) > firstReadAt - RACE_WINDOW_MS)) {
    const reread = await getPortfolio(walletAddress, balances);
    held = lowerBalances(held, balancesByPool(reread.tokens));
  }
  const unexplained = unexplainedUnits(replayLots(history.transfers), held);
  const pools = replayLots(history.transfers, unexplained);
  const truncated = new Set(history.truncatedNetworks);
  return { tokens: portfolio.tokens.map(token => tokenLots(token, pools, held, truncated)) };
}
