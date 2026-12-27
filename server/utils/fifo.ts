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
  origin: DatedLotOrigin;
  /** The arrival whose timestamp is `acquiredAt`; a carried Lot keeps its sent Lot's. */
  arrival: LotArrival;
}

/** Longest gap between a send and the arrival that carries its dates. */
export const CARRY_WINDOW_MS = 2 * 60 * 60 * 1000;
/** An arrival carries a send's dates when it is at least this share of it (bridge fees). */
const CARRY_MIN_PERCENT = 99n;

export function poolKey(network: NetworkId, tokenAddress: string | null): string {
  return `${network}:${tokenAddress?.toLowerCase() ?? "native"}`;
}

const keyOf = (t: Transfer) => poolKey(t.network, t.tokenAddress);

/** A Lot of `amount` units dated on the arrival `t`. */
const lotFrom = (t: Transfer, amount: bigint): Lot => ({
  acquiredAt: t.timestamp,
  amount,
  origin: "transfer",
  arrival: { network: t.network, transactionHash: t.hash },
});

/** A transfer with its timestamp parsed once, since the replay compares it many times. */
type TimedTransfer = Transfer & { at: number };

/** One pool at one instant, where the data gives no order. */
const instantPool = (t: TimedTransfer) => `${t.at}|${keyOf(t)}`;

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

function rescaleUp(amount: bigint, from: number, to: number): bigint {
  if (to >= from) return amount * 10n ** BigInt(to - from);
  const unit = 10n ** BigInt(from - to);
  return (amount + unit - 1n) / unit;
}

const minOf = (a: bigint, b: bigint) => (a < b ? a : b);
const maxOf = (a: bigint, b: bigint) => (a > b ? a : b);

/** Whether `arrival` looks like the units of `send` arriving over a bridge (AC-4's rule). */
function isCarryOf(send: TimedTransfer, arrival: TimedTransfer): boolean {
  if (arrival.network === send.network) return false;
  if (!send.symbol || !arrival.symbol) return false;
  if (send.symbol.toUpperCase() !== arrival.symbol.toUpperCase()) return false;
  const gap = arrival.at - send.at;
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
 * once. Returns arrival id → send id.
 */
function matchCarries(transfers: TimedTransfer[]): Map<string, string> {
  const byTime = [...transfers].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
  const arrivals = byTime.filter(t => t.direction === "in");
  const matched = new Map<string, string>();

  // Sends come in time order, so an arrival earlier than one send is earlier than
  // every later send too: each search starts at `first` and stops past the window.
  let first = 0;
  for (const send of byTime) {
    if (send.direction !== "out") continue;
    while ((arrivals[first]?.at ?? Infinity) < send.at) first += 1;
    for (let i = first; i < arrivals.length; i += 1) {
      const arrival = arrivals[i];
      if (!arrival || arrival.at - send.at > CARRY_WINDOW_MS) break;
      if (!matched.has(arrival.id) && isCarryOf(send, arrival)) {
        matched.set(arrival.id, send.id);
        break;
      }
    }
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
  const at = Date.parse(lot.acquiredAt);
  const last = pool.at(-1);
  // Plain arrivals replay in time order and so belong at the end; only carried
  // Lots, which keep older dates, need the scan.
  if (!last || Date.parse(last.acquiredAt) <= at) {
    pool.push(lot);
    return;
  }
  // A binary search, not a scan: bridges leaving one pool in one second each
  // carry the newest Lots of their shared take, so one arrival pool can receive
  // thousands of older Lots, and a scan per Lot grows with their square.
  let low = 0;
  let high = pool.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    const lotAt = pool[mid];
    if (lotAt && Date.parse(lotAt.acquiredAt) > at) high = mid;
    else low = mid + 1;
  }
  pool.splice(low, 0, lot);
}

/** What a bridge's send took, in the send's raw units. */
interface SentLots {
  /** Lots whose purchase dates the arrival may keep. */
  lots: Lot[];
  /** Units whose carried date the arrival must not keep; they are dated on arrival. */
  datedOnArrival: bigint;
  decimals: number;
}

/** A piece of what a pool's bridges took together at one instant. */
interface TakenPart {
  lot: Lot;
  datedOnArrival: boolean;
}

/** The units at positions [from, from + amount) of what the bridges took together, newest last. */
function unitsAt(taken: TakenPart[], from: bigint, amount: bigint, decimals: number): SentLots {
  const sent: SentLots = { lots: [], datedOnArrival: 0n, decimals };
  let start = 0n;
  for (const { lot, datedOnArrival } of taken) {
    const overlap = minOf(start + lot.amount, from + amount) - maxOf(start, from);
    start += lot.amount;
    if (overlap <= 0n) continue;
    if (datedOnArrival) sent.datedOnArrival += overlap;
    else sent.lots.push({ ...lot, amount: overlap });
  }
  return sent;
}

/**
 * The arrival's share of a send's Lots: the newest of them, so a shortfall
 * (bridge fee) comes off the oldest and never makes a carried date early.
 * Units dated on arrival count as the newest. Units the send's known Lots
 * cannot cover are dated on arrival too.
 *
 * When the arrival has fewer decimals, the running total is rescaled rather
 * than each Lot, so fractions of a unit left by several Lots still add up; a
 * unit made from two Lots takes the newer date.
 */
function carriedLots(sent: SentLots, arrival: Transfer): Lot[] {
  const sentTotal = sent.lots.reduce((sum, lot) => sum + lot.amount, sent.datedOnArrival);
  const covered = minOf(rescale(sentTotal, sent.decimals, arrival.decimals), arrival.amount);
  const carried: Lot[] = [];
  let walked = sent.datedOnArrival;
  const givenOnArrival = minOf(rescaleUp(walked, sent.decimals, arrival.decimals), covered);
  let given = givenOnArrival;
  for (const lot of [...sent.lots].reverse()) {
    if (given === covered) break;
    walked += lot.amount;
    const upTo = minOf(rescaleUp(walked, sent.decimals, arrival.decimals), covered);
    if (upTo > given) carried.unshift({ ...lot, amount: upTo - given, origin: "bridge" });
    given = upTo;
  }
  const left = arrival.amount - (given - givenOnArrival);
  if (left > 0n) carried.push(lotFrom(arrival, left));
  return carried;
}

/**
 * At one instant the data gives no order, so transfers there run in steps
 * that make each carried Lot exist before it is spent: a carried arrival runs
 * one step after its send when they share the instant, and a pool's sends run
 * one step after the last carried arrival into that pool at that instant, so
 * they can spend its older Lot. Returns transfer id → step, and the ids of
 * carried arrivals that sit on a cycle: two Networks bridging to each other
 * within one instant have no order that is not an arbitrary pick, and one
 * pick would date a Lot earlier than the other.
 */
function sameInstantSteps(
  timed: TimedTransfer[],
  carries: Map<string, string>,
): { steps: Map<string, number>; cyclic: Set<string> } {
  const byId = new Map(timed.map(t => [t.id, t]));
  const carriedInto = new Map<string, TimedTransfer[]>();
  for (const t of timed) {
    if (!carries.has(t.id)) continue;
    const arrivals = carriedInto.get(instantPool(t));
    if (arrivals) arrivals.push(t);
    else carriedInto.set(instantPool(t), [t]);
  }

  const steps = new Map<string, number>();
  const cyclic = new Set<string>();
  const path: TimedTransfer[] = [];
  const stepOf = (t: TimedTransfer): number => {
    const known = steps.get(t.id);
    if (known !== undefined) return known;
    const at = path.indexOf(t);
    if (at >= 0) {
      for (const onCycle of path.slice(at)) if (onCycle.direction === "in") cyclic.add(onCycle.id);
      return 0;
    }
    path.push(t);
    let step = 0;
    if (t.direction === "in") {
      const send = byId.get(carries.get(t.id) ?? "");
      if (send && send.at === t.at) step = stepOf(send) + 1;
    } else {
      for (const arrival of carriedInto.get(instantPool(t)) ?? []) {
        step = Math.max(step, stepOf(arrival) + 1);
      }
    }
    path.pop();
    steps.set(t.id, step);
    return step;
  };
  timed.forEach(stepOf);
  return { steps, cyclic };
}

/**
 * Replays transfers oldest first into open Lots, keyed by `poolKey`. An
 * arrival opens a Lot; a send takes from the oldest Lot first and a partial
 * send splits it. A send beyond every known arrival takes what there is.
 *
 * `unexplained` gives, per pool, the units an earlier replay held beyond the
 * balance (`surplusOver`): mostly gas paid in the native Token, which the
 * history never shows. Gas paid before a bridge came off the oldest units, so
 * before each bridge's send the pool's oldest units are set aside until that
 * many are aside in total across all its bridges, and the bridge carries the
 * dates after them; gas paid later only makes those dates later. The
 * set-aside units rejoin the pool at the end, where squaring with the balance
 * removes them.
 *
 * The data gives no order to bridges leaving one pool at one instant, and the
 * one replayed first would take the oldest units. So they take together: the
 * pool loses the oldest units of their total, and each bridge carries the
 * units it would have taken leaving last, the newest of that take, as much as
 * it sent. Their gas is set aside before they take.
 *
 * A bridge's send in the instant a carry lands in its pool may truly have left
 * before the carry arrived. So when the pool, once the gas is set aside and
 * before that instant's bridges take, holds any Lot besides those of one carry
 * that landed at that instant (its own Lots, or a second carry's), the units
 * the bridges take from Lots carried in then are dated on arrival wherever
 * they land, and count as the newest units of their take. When the pool holds
 * only one carry's Lots, the bridges can only have spent that carry, and its
 * dates travel onward.
 */
export function replayLots(
  transfers: Transfer[],
  unexplained: ReadonlyMap<string, bigint> = new Map(),
): Map<string, Lot[]> {
  const timed: TimedTransfer[] = transfers
    .map(t => ({ ...t, at: Date.parse(t.timestamp) }))
    .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
  const carries = matchCarries(timed);
  // Dropping a cycle's carries dates those arrivals on arrival, which errs
  // late. One pass marks an arrival on every cycle, and removing carries adds
  // no cycle; the steps are worked out again because the first pass broke each
  // cycle at an arbitrary point.
  const first = sameInstantSteps(timed, carries);
  let steps = first.steps;
  if (first.cyclic.size > 0) {
    first.cyclic.forEach(id => carries.delete(id));
    steps = sameInstantSteps(timed, carries).steps;
  }
  const carriedSends = new Set(carries.values());

  // Within a step the order is chosen so that dates err late (ADR-0007):
  // plain arrivals first, then other sends, which take the oldest units, then
  // carried sends, which so carry newer ones, then carried arrivals.
  const kindRank = (t: TimedTransfer) => {
    if (t.direction === "in") return carries.has(t.id) ? 3 : 0;
    return carriedSends.has(t.id) ? 2 : 1;
  };
  const ordered = timed.sort(
    (a, b) =>
      a.at - b.at ||
      (steps.get(a.id) ?? 0) - (steps.get(b.id) ?? 0) ||
      kindRank(a) - kindRank(b) ||
      a.id.localeCompare(b.id),
  );

  // A pool's bridges at one instant share a step and a rank, so nothing enters
  // or leaves that pool between them and the first can take for all of them.
  const bridgesAt = new Map<string, TimedTransfer[]>();
  for (const t of ordered) {
    if (!carriedSends.has(t.id)) continue;
    const bridges = bridgesAt.get(instantPool(t));
    if (bridges) bridges.push(t);
    else bridgesAt.set(instantPool(t), [t]);
  }

  const pools = new Map<string, Lot[]>();
  const poolFor = (key: string) => {
    let pool = pools.get(key);
    if (!pool) pools.set(key, (pool = []));
    return pool;
  };
  const sentLots = new Map<string, SentLots>();
  const setAside = new Map<string, { lots: Lot[]; amount: bigint }>();
  // Per pool, the last instant a carry landed and each Lot a carry opened then,
  // with that carry's arrival id. Lots are known by identity: takeOldest leaves
  // the rest of a split Lot in the pool as the same object and hands out a copy
  // of the part it takes.
  const carriedIn = new Map<string, { at: number; lots: Map<Lot, string> }>();

  for (const t of ordered) {
    const key = keyOf(t);
    const pool = poolFor(key);
    if (t.direction === "out") {
      if (carriedSends.has(t.id)) {
        // The first of the instant's bridges from this pool took for all of them.
        if (sentLots.has(t.id)) continue;
        const bridges = bridgesAt.get(instantPool(t)) ?? [t];
        const aside = setAside.get(key) ?? { lots: [], amount: 0n };
        setAside.set(key, aside);
        for (const lot of takeOldest(pool, (unexplained.get(key) ?? 0n) - aside.amount)) {
          aside.lots.push(lot);
          aside.amount += lot.amount;
        }
        const carriedNow = carriedIn.get(key);
        // A Lot no carry opened at this instant maps to undefined: a source of its own.
        const holdsOther =
          carriedNow?.at === t.at && new Set(pool.map(lot => carriedNow.lots.get(lot))).size > 1;
        // takeOldest takes from the head of the pool in order, so the i-th Lot
        // taken comes from the i-th Lot of the pool before the take.
        const fromCarry = holdsOther ? pool.map(lot => carriedNow.lots.has(lot)) : [];
        const total = bridges.reduce((sum, bridge) => sum + bridge.amount, 0n);
        // Units dated on arrival count as the newest, as in carriedLots: a
        // carry older than the pool's own Lots may have landed after the
        // bridges left, when they took newer Lots instead. The sort is stable,
        // so the rest stay oldest first.
        const taken = takeOldest(pool, total)
          .map((lot, i) => ({ lot, datedOnArrival: fromCarry[i] ?? false }))
          .sort((a, b) => Number(a.datedOnArrival) - Number(b.datedOnArrival));
        for (const bridge of bridges) {
          sentLots.set(
            bridge.id,
            unitsAt(taken, total - bridge.amount, bridge.amount, bridge.decimals),
          );
        }
      } else {
        takeOldest(pool, t.amount);
      }
      continue;
    }
    const sendId = carries.get(t.id);
    const sent = sendId ? sentLots.get(sendId) : undefined;
    const lots: Lot[] = sent ? carriedLots(sent, t) : [lotFrom(t, t.amount)];
    lots.forEach(lot => insertByDate(pool, lot));
    if (sent) {
      let carriedNow = carriedIn.get(key);
      if (carriedNow?.at !== t.at) {
        carriedIn.set(key, (carriedNow = { at: t.at, lots: new Map() }));
      }
      lots.forEach(lot => carriedNow.lots.set(lot, t.id));
    }
  }
  for (const [key, aside] of setAside) {
    aside.lots.forEach(lot => insertByDate(poolFor(key), lot));
  }
  return pools;
}

/**
 * What the open Lots hold beyond the balance (negative when they hold less),
 * or 0 when the difference is under one part in a billion of the balance,
 * which is rounding in the balance.
 */
function differenceFrom(lots: Lot[], balance: bigint): bigint {
  const diff = lots.reduce((sum, lot) => sum + lot.amount, 0n) - balance;
  const magnitude = diff < 0n ? -diff : diff;
  return magnitude * 1_000_000_000n < balance ? 0n : diff;
}

/** The units open Lots hold beyond the balance, past its rounding; 0 for none. */
function surplusOver(lots: Lot[], balance: bigint): bigint {
  const diff = differenceFrom(lots, balance);
  return diff > 0n ? diff : 0n;
}

/** A pool's Lots after squaring, and the units no Lot explains. */
export interface SquaredPool {
  lots: Lot[];
  unknownAmount: bigint;
}

/**
 * Squares open Lots with the live balance. A surplus comes off the oldest Lots
 * (gas and fees are not in the transfer data); a shortfall is returned as an
 * amount with no date, never given an invented one. A difference smaller than
 * one part in a billion of the balance is rounding in the balance and ignored.
 */
export function squareWithBalance(lots: Lot[], balance: bigint): SquaredPool {
  const copy = lots.map(lot => ({ ...lot }));
  const diff = differenceFrom(copy, balance);

  if (diff === 0n) return { lots: copy, unknownAmount: 0n };
  if (diff > 0n) {
    takeOldest(copy, diff);
    return { lots: copy, unknownAmount: 0n };
  }
  return { lots: copy, unknownAmount: -diff };
}

/**
 * Every pool's Lots squared with one balance map: replay the history, find
 * the units each pool holds beyond its balance (gas the history never shows),
 * replay again with those set aside so a bridge's carried dates are not
 * earlier than gas allows, then square each pool. The surplus and the squaring
 * read the same `balances`, so they cannot come from different moments. A pool
 * missing from the map holds nothing, so dust in a Token outside the
 * Portfolio only makes carried dates later; a pool in the map with no transfers
 * squares to an unknown amount of its whole balance.
 */
export function squaredLots(
  transfers: Transfer[],
  balances: ReadonlyMap<string, bigint>,
): Map<string, SquaredPool> {
  const unexplained = new Map<string, bigint>();
  for (const [key, lots] of replayLots(transfers)) {
    const surplus = surplusOver(lots, balances.get(key) ?? 0n);
    if (surplus > 0n) unexplained.set(key, surplus);
  }
  const pools = replayLots(transfers, unexplained);
  const squared = new Map<string, SquaredPool>();
  for (const key of new Set([...pools.keys(), ...balances.keys()])) {
    squared.set(key, squareWithBalance(pools.get(key) ?? [], balances.get(key) ?? 0n));
  }
  return squared;
}
