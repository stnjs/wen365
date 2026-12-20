import { lotCountdown, type LotCountdown } from "#shared/utils/holdingPeriod";

export interface LotRow {
  lot: LotDto;
  /** Null when the purchase date is unknown. */
  countdown: LotCountdown | null;
}

/**
 * `upcoming`: a Lot still counting down; `long-term`: every dated Lot is
 * long-term; `undated`: no Lot has a known purchase date.
 */
export type RowGroup = "upcoming" | "long-term" | "undated";

const GROUP_ORDER: Record<RowGroup, number> = { upcoming: 0, "long-term": 1, undated: 2 };

export interface TokenRow {
  key: string;
  token: TokenLotsDto;
  lots: LotRow[];
  group: RowGroup;
  /** The soonest Long-term date still ahead, with its days left. */
  next: LotCountdown | null;
  totalValue: number;
}

/**
 * One row per Token, soonest upcoming Long-term date first; Tokens whose dated
 * Lots are all long-term next; Tokens with no dated Lot last. Ties go to the
 * larger value.
 */
export function buildTokenRows(tokens: TokenLotsDto[], now: Date, timeZone?: string): TokenRow[] {
  const rows = tokens.map((token): TokenRow => {
    const lots = token.lots.map(lot => ({
      lot,
      countdown: lot.acquiredAt ? lotCountdown(lot.acquiredAt, now, timeZone) : null,
    }));
    const dated = lots.flatMap(l => (l.countdown ? [l.countdown] : []));
    const pending = dated.filter(c => !c.isLongTerm).sort((a, b) => a.daysLeft - b.daysLeft);
    const group: RowGroup =
      pending.length > 0 ? "upcoming" : dated.length > 0 ? "long-term" : "undated";
    return {
      key: `${token.network}:${token.tokenAddress ?? "native"}`,
      token,
      lots,
      group,
      next: pending[0] ?? null,
      totalValue: token.lots.reduce((sum, lot) => sum + lot.value, 0),
    };
  });

  return rows.sort(
    (a, b) =>
      GROUP_ORDER[a.group] - GROUP_ORDER[b.group] ||
      (a.next && b.next ? a.next.daysLeft - b.next.daysLeft : 0) ||
      b.totalValue - a.totalValue,
  );
}

const DATE_FORMAT = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** "16 Mar 2025" for a calendar date. */
export function formatCalendarDate(date: string): string {
  return DATE_FORMAT.format(new Date(`${date}T00:00:00Z`));
}

export const ORIGIN_LABEL: Record<LotOrigin, string> = {
  transfer: "Arrived by transfer",
  bridge: "Carried across Networks",
  unknown: "Not in the transfer history",
};
