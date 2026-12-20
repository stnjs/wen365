/**
 * Holding period and Long-term date of a Lot (ADR-0007).
 *
 * A calendar date is an ISO `YYYY-MM-DD` string. Dates are read in the
 * browser's time zone unless one is given: tax offices give no rule on the
 * time zone, and the person reading the countdown lives in theirs.
 */
export type CalendarDate = string;

interface HoldingPeriodRule {
  /** First purchase date the rule covers. */
  from: CalendarDate;
  years: number;
  /** Days added after the anniversary: Germany (§23 EStG with §§187–188 BGB) and the US (IRS Pub. 544) both count the holding period from the day after purchase, so a Lot becomes long-term the day after its anniversary. */
  extraDays: number;
}

/**
 * Keyed by purchase date; the last rule whose `from` is on or before the
 * purchase date applies. A future law change for later purchases becomes a
 * new row here instead of a branch in the code.
 */
const ONE_YEAR_AND_A_DAY: HoldingPeriodRule = { from: "0001-01-01", years: 1, extraDays: 1 };

export const HOLDING_PERIOD_RULES: readonly HoldingPeriodRule[] = [ONE_YEAR_AND_A_DAY];

const MS_PER_DAY = 86_400_000;

function parse(date: CalendarDate): [number, number, number] {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return [y, m, d];
}

function format(y: number, m: number, d: number): CalendarDate {
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function toUtcMs(date: CalendarDate): number {
  const [y, m, d] = parse(date);
  return Date.UTC(y, m - 1, d);
}

function fromUtcMs(ms: number): CalendarDate {
  const date = new Date(ms);
  return format(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

/** The calendar date of an instant in a time zone (the runtime's own when omitted). */
export function calendarDate(instant: string | Date, timeZone?: string): CalendarDate {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(typeof instant === "string" ? new Date(instant) : instant);
  const part = (type: string) => Number(parts.find(p => p.type === type)?.value);
  return format(part("year"), part("month"), part("day"));
}

function ruleFor(purchase: CalendarDate): HoldingPeriodRule {
  const rule = [...HOLDING_PERIOD_RULES].reverse().find(r => r.from <= purchase);
  return rule ?? ONE_YEAR_AND_A_DAY;
}

/**
 * Same calendar date `years` later — the last day of the month when that date
 * does not exist (29 Feb → 28 Feb) — plus the rule's extra days.
 */
export function longTermDate(purchase: CalendarDate): CalendarDate {
  const rule = ruleFor(purchase);
  const [y, m, d] = parse(purchase);
  const year = y + rule.years;
  const lastDay = new Date(Date.UTC(year, m, 0)).getUTCDate();
  const anniversary = format(year, m, Math.min(d, lastDay));
  return fromUtcMs(toUtcMs(anniversary) + rule.extraDays * MS_PER_DAY);
}

/** Whole calendar days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: CalendarDate, to: CalendarDate): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / MS_PER_DAY);
}

export interface LotCountdown {
  purchaseDate: CalendarDate;
  longTermDate: CalendarDate;
  daysLeft: number;
  isLongTerm: boolean;
}

export function lotCountdown(acquiredAt: string, now: Date, timeZone?: string): LotCountdown {
  const purchaseDate = calendarDate(acquiredAt, timeZone);
  const target = longTermDate(purchaseDate);
  const daysLeft = Math.max(0, daysBetween(calendarDate(now, timeZone), target));
  return { purchaseDate, longTermDate: target, daysLeft, isLongTerm: daysLeft === 0 };
}
