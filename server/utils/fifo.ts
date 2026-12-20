import type { Transfer } from "@server/providers";

/**
 * FIFO Lots per Token per Network, replayed from transfer history (ADR-0007).
 * Pure and integer-exact: amounts are raw Token units as bigint.
 */

export interface Lot {
  /** ISO 8601 UTC instant the units were acquired. */
  acquiredAt: string;
  amount: bigint;
  /** A replayed Lot always has a date; `unknown` belongs only to the squaring shortfall. */
  origin: Exclude<LotOrigin, "unknown">;
  txHash: string;
}

/** Longest gap between a send and the arrival that carries its dates. */
export const CARRY_WINDOW_MS = 2 * 60 * 60 * 1000;
/** An arrival carries a send's dates when it is at least this share of it (bridge fees). */
const CARRY_MIN_PERCENT = 99n;

export function poolKey(network: NetworkId, tokenAddress: string | null): string {
  return `${network}:${tokenAddress?.toLowerCase() ?? "native"}`;
}

const keyOf = (t: Transfer) => poolKey(t.network, t.tokenAddress);
const timeOf = (t: { timestamp: string }) => Date.parse(t.timestamp);
const txKey = (t: Transfer) => `${t.network}:${t.txHash}`;

/** Transactions on a Network in which the Address both sent and received: trades. */
function swapTransactions(transfers: Transfer[]): Set<string> {
  const outs = new Set(transfers.filter(t => t.direction === "out").map(txKey));
  const ins = new Set(transfers.filter(t => t.direction === "in").map(txKey));
  return new Set([...outs].filter(k => ins.has(k)));
}

/** Both amounts at the larger of the two decimals, so they compare exactly. */
function atCommonScale(
  a: bigint,
  aDecimals: number,
  b: bigint,
  bDecimals: number,
): [bigint, bigint] {
  const scale = Math.max(aDecimals, bDecimals);
  return [a * 10n ** BigInt(scale - aDecimals), b * 10n ** BigInt(scale - bDecimals)];
}

function rescale(amount: bigint, from: number, to: number): bigint {
  return to >= from ? amount * 10n ** BigInt(to - from) : amount / 10n ** BigInt(from - to);
}

function qualifies(send: Transfer, arrival: Transfer): boolean {
  if (arrival.network === send.network) return false;
  if (!send.symbol || !arrival.symbol) return false;
  if (send.symbol.toUpperCase() !== arrival.symbol.toUpperCase()) return false;
  const gap = timeOf(arrival) - timeOf(send);
  if (gap < 0 || gap > CARRY_WINDOW_MS) return false;
  const [sent, arrived] = atCommonScale(
    send.amount,
    send.decimals,
    arrival.amount,
    arrival.decimals,
  );
  return arrived <= sent && arrived * 100n >= sent * CARRY_MIN_PERCENT;
}

/**
 * Pairs each send with the earliest arrival on another Network that looks like
 * the same units arriving over a bridge. Each send and arrival pairs at most
 * once; trades never pair. Returns arrival id → send id.
 */
function matchCarries(transfers: Transfer[], swaps: Set<string>): Map<string, string> {
  const byTime = [...transfers].sort((a, b) => timeOf(a) - timeOf(b) || a.id.localeCompare(b.id));
  const arrivals = byTime.filter(t => t.direction === "in" && !swaps.has(txKey(t)));
  const matched = new Map<string, string>();

  for (const send of byTime) {
    if (send.direction !== "out" || swaps.has(txKey(send))) continue;
    const arrival = arrivals.find(a => !matched.has(a.id) && qualifies(send, a));
    if (arrival) matched.set(arrival.id, send.id);
  }
  return matched;
}

/** Removes `amount` from the oldest Lots first; returns the units removed, oldest first. */
function takeOldest(pool: Lot[], amount: bigint): Lot[] {
  const taken: Lot[] = [];
  let left = amount;
  for (let lot = pool[0]; lot && left > 0n; lot = pool[0]) {
    if (lot.amount <= left) {
      pool.shift();
      taken.push(lot);
      left -= lot.amount;
    } else {
      taken.push({ ...lot, amount: left });
      lot.amount -= left;
      left = 0n;
    }
  }
  return taken;
}

/** Keeps the pool ordered by purchase date, so FIFO sends the oldest units first. */
function insertByDate(pool: Lot[], lot: Lot): void {
  const at = timeOf({ timestamp: lot.acquiredAt });
  const index = pool.findIndex(l => timeOf({ timestamp: l.acquiredAt }) > at);
  if (index === -1) pool.push(lot);
  else pool.splice(index, 0, lot);
}

/**
 * The arrival's share of a send's Lots: the newest of them, so a shortfall
 * (bridge fee) comes off the oldest and no carried date is earlier than the
 * true one. Units the send's known Lots cannot cover are dated on arrival.
 */
function carriedLots(sentLots: Lot[], sentDecimals: number, arrival: Transfer): Lot[] {
  const carried: Lot[] = [];
  let left = arrival.amount;
  for (const lot of [...sentLots].reverse()) {
    if (left === 0n) break;
    const amount = rescale(lot.amount, sentDecimals, arrival.decimals);
    const part = amount < left ? amount : left;
    if (part > 0n) carried.unshift({ ...lot, amount: part, origin: "bridge" });
    left -= part;
  }
  if (left > 0n) {
    carried.push({
      acquiredAt: arrival.timestamp,
      amount: left,
      origin: "transfer",
      txHash: arrival.txHash,
    });
  }
  return carried;
}

/**
 * Replays transfers oldest first into open Lots, keyed by `poolKey`. An
 * arrival opens a Lot; a send takes from the oldest Lot first and a partial
 * send splits it. A send beyond every known arrival takes what there is.
 */
export function replayLots(transfers: Transfer[]): Map<string, Lot[]> {
  const swaps = swapTransactions(transfers);
  const carries = matchCarries(transfers, swaps);
  const carriedSends = new Set(carries.values());

  // At one instant, plain arrivals go before sends (a send cannot spend units
  // that arrive later), and carried arrivals after them (their send must run first).
  const rank = (t: Transfer) => (t.direction === "out" ? 1 : carries.has(t.id) ? 2 : 0);
  const ordered = [...transfers].sort(
    (a, b) => timeOf(a) - timeOf(b) || rank(a) - rank(b) || a.id.localeCompare(b.id),
  );

  const pools = new Map<string, Lot[]>();
  const poolFor = (key: string) => {
    let pool = pools.get(key);
    if (!pool) pools.set(key, (pool = []));
    return pool;
  };
  const sentLots = new Map<string, { lots: Lot[]; decimals: number }>();

  for (const t of ordered) {
    const pool = poolFor(keyOf(t));
    if (t.direction === "out") {
      const taken = takeOldest(pool, t.amount);
      if (carriedSends.has(t.id)) sentLots.set(t.id, { lots: taken, decimals: t.decimals });
      continue;
    }
    const sendId = carries.get(t.id);
    const sent = sendId ? sentLots.get(sendId) : undefined;
    const lots = sent
      ? carriedLots(sent.lots, sent.decimals, t)
      : [
          {
            acquiredAt: t.timestamp,
            amount: t.amount,
            origin: swaps.has(txKey(t)) ? "swap" : "transfer",
            txHash: t.txHash,
          } satisfies Lot,
        ];
    lots.forEach(lot => insertByDate(pool, lot));
  }
  return pools;
}

/**
 * Squares open Lots with the live balance. A surplus comes off the oldest Lots
 * (gas and fees are not in the transfer data); a shortfall is returned as an
 * amount with no date, never given an invented one. A difference smaller than
 * one part in a billion of the balance is rounding in the balance and ignored.
 */
export function squareWithBalance(
  lots: Lot[],
  balance: bigint,
): { lots: Lot[]; unknownAmount: bigint } {
  const copy = lots.map(lot => ({ ...lot }));
  const held = copy.reduce((sum, lot) => sum + lot.amount, 0n);
  const diff = held - balance;
  const magnitude = diff < 0n ? -diff : diff;

  if (magnitude * 1_000_000_000n < balance) return { lots: copy, unknownAmount: 0n };
  if (diff > 0n) {
    takeOldest(copy, diff);
    return { lots: copy, unknownAmount: 0n };
  }
  return { lots: copy, unknownAmount: -diff };
}
