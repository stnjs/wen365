import { daysBetween, type CalendarDate, type LotCountdown } from "#shared/utils/holdingPeriod";
import type { UpcomingLot } from "~/components/holdingPeriod/holdingPeriodView";

/** Upcoming Lots of one Token on one Network whose Long-term dates share a calendar month. */
export interface TimelineMark {
  key: string;
  token: TokenLotsDto;
  /** The mark's soonest Lot, which places it on the axis. */
  first: LotCountdown;
  last: LotCountdown;
  amount: number;
  value: number;
  count: number;
  status: "soon" | "later";
}

/** One Token on one Network, its marks soonest first. */
export interface TimelineLane {
  key: string;
  token: TokenLotsDto;
  marks: TimelineMark[];
}

export interface TimelineTick {
  /** The month, "Jan". */
  label: string;
  /** On the first tick and on January only. */
  year?: string;
  /** Days after today. */
  at: number;
}

export interface TimelineAxis {
  /** Days from today to the axis's end. */
  spanDays: number;
  ticks: TimelineTick[];
}

const laneKey = (lot: UpcomingLot) => `${lot.token.network}:${lot.token.tokenAddress ?? "native"}`;

/** Marks soonest first; `lots` must come soonest first, as `upcomingLots` gives them. */
export function timelineMarks(lots: UpcomingLot[]): TimelineMark[] {
  const marks = new Map<string, TimelineMark>();
  for (const lot of lots) {
    const key = `${laneKey(lot)}:${lot.countdown.longTermDate.slice(0, 7)}`;
    const mark = marks.get(key);
    if (mark) {
      mark.last = lot.countdown;
      mark.amount += lot.lot.amount;
      mark.value += lot.lot.value;
      mark.count += 1;
    } else {
      marks.set(key, {
        key,
        token: lot.token,
        first: lot.countdown,
        last: lot.countdown,
        amount: lot.lot.amount,
        value: lot.lot.value,
        count: 1,
        status: lot.status === "soon" ? "soon" : "later",
      });
    }
  }
  return [...marks.values()];
}

/** Lanes in the order of their soonest mark. */
export function timelineLanes(marks: TimelineMark[]): TimelineLane[] {
  const lanes = new Map<string, TimelineLane>();
  for (const mark of marks) {
    const key = `${mark.token.network}:${mark.token.tokenAddress ?? "native"}`;
    const lane = lanes.get(key) ?? { key, token: mark.token, marks: [] };
    lane.marks.push(mark);
    lanes.set(key, lane);
  }
  return [...lanes.values()];
}

export interface PlacedMark {
  mark: TimelineMark;
  /** 0 for the lane's first row of labels. */
  row: number;
  /** The label sits on the left of its dot. */
  flipped: boolean;
}

/**
 * Places a lane's marks, soonest first, in rows so no two labels overlap.
 * `labelShare` is a label's width as a share of the axis; a label that would
 * run past the axis's end sits on the left of its dot instead.
 */
export function placeMarks(
  marks: TimelineMark[],
  spanDays: number,
  labelShare: number,
): PlacedMark[] {
  const rowEnds: number[] = [];
  return marks.map(mark => {
    const at = mark.first.daysLeft / spanDays;
    const flipped = at + labelShare > 1;
    const start = flipped ? at - labelShare : at;
    const free = rowEnds.findIndex(end => end <= start);
    const row = free === -1 ? rowEnds.length : free;
    rowEnds[row] = start + labelShare;
    return { mark, row, flipped };
  });
}

const MONTH = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });

/**
 * A tick on the first day of each of the next 12 months, the year on the first
 * tick and on January. The axis ends on the first day of the 13th month, which
 * no Long-term date passes: a Lot bought today turns long-term a year and a day
 * later, inside the 12th month or on that first day.
 */
export function timelineAxis(today: CalendarDate): TimelineAxis {
  const [year, month] = today.split("-").map(Number) as [number, number];
  const firstOf = (offset: number) => new Date(Date.UTC(year, month - 1 + offset, 1));
  const toCalendarDate = (date: Date) => date.toISOString().slice(0, 10);
  const ticks = Array.from({ length: 12 }, (_, index): TimelineTick => {
    const date = firstOf(index + 1);
    const withYear = index === 0 || date.getUTCMonth() === 0;
    return {
      label: MONTH.format(date),
      ...(withYear && { year: String(date.getUTCFullYear()) }),
      at: daysBetween(today, toCalendarDate(date)),
    };
  });
  return { spanDays: daysBetween(today, toCalendarDate(firstOf(13))), ticks };
}

const DAY_MONTH = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

const dayOf = (date: CalendarDate) => Number(date.slice(8, 10));

/** "Jan 11", or "Jan 11–28" for a mark of several dates; the year follows when asked. */
export function formatMarkDate(mark: TimelineMark, withYear = false): string {
  const first = DAY_MONTH.format(new Date(`${mark.first.longTermDate}T00:00:00Z`));
  const range =
    mark.first.longTermDate === mark.last.longTermDate
      ? first
      : `${first}–${dayOf(mark.last.longTermDate)}`;
  return withYear ? `${range}, ${mark.first.longTermDate.slice(0, 4)}` : range;
}

/** "17 days left", or "17–34 days left" for a mark of several dates. */
export function formatMarkDaysLeft(mark: TimelineMark): string {
  const { daysLeft: first } = mark.first;
  const { daysLeft: last } = mark.last;
  if (first === last) return first === 1 ? "1 day left" : `${first} days left`;
  return `${first}–${last} days left`;
}
