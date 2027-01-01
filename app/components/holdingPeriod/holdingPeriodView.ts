import type { AvatarProps } from "@nuxt/ui";
import {
  daysBetween,
  lotCountdown,
  type CalendarDate,
  type LotCountdown,
} from "#shared/utils/holdingPeriod";
import { NETWORK_BY_ID } from "#shared/config/networks";
import { networkToNameMap } from "~/components/portfolio/AssetsTable/config";

/**
 * `longTerm`: the Long-term date is today or earlier; `soon`: it is 1 to
 * `SOON_DAYS` days away; `later`: further; `undated`: the transfer history does
 * not give the purchase date.
 */
export type LotStatus = "longTerm" | "soon" | "later" | "undated";

export const SOON_DAYS = 90;

export interface ExplorerLink {
  href: string;
  /** What the page shows, as in "its arrival on Etherscan". */
  destination: string;
}

export const LOT_LINK_CLASS =
  "rounded-md hover:bg-elevated/50 outline-primary focus-visible:outline-2 -outline-offset-2";

export interface LotView {
  lot: LotDto;
  /** Null when the purchase date is unknown. */
  countdown: LotCountdown | null;
  status: LotStatus;
  /** Null in demo mode, whose Lots have no transactions and no Address. */
  explorerLink: ExplorerLink | null;
}

/**
 * `upcoming`: a Lot still counts down; `longTerm`: every dated Lot is
 * long-term; `undated`: no Lot has a purchase date, or the history was too long.
 */
export type TokenGroup = "upcoming" | "longTerm" | "undated";

export interface TokenView {
  key: string;
  token: TokenLotsDto;
  /** Oldest first, as the endpoint sends them. */
  lots: LotView[];
  group: TokenGroup;
  /**
   * The soonest Long-term date still ahead; once every dated Lot is long-term,
   * the oldest Lot's; null without a dated Lot.
   */
  next: LotCountdown | null;
}

export interface UpcomingLot extends LotView {
  key: string;
  token: TokenLotsDto;
  countdown: LotCountdown;
}

export type StatusSums = Record<LotStatus, number>;

const GROUP_ORDER: Record<TokenGroup, number> = { upcoming: 0, longTerm: 1, undated: 2 };

export function lotStatus(countdown: LotCountdown | null): LotStatus {
  if (!countdown) return "undated";
  if (countdown.isLongTerm) return "longTerm";
  return countdown.daysLeft <= SOON_DAYS ? "soon" : "later";
}

/**
 * Where a Lot can be checked on a Block explorer: a dated Lot's arrival, on
 * the Network it arrived on, which for a carried Lot is another Network; a
 * Lot with its date unknown has no arrival, so the Address's transfers of
 * the Token on its own Network.
 */
export function lotExplorerLink(
  lot: LotDto,
  token: TokenLotsDto,
  address: string | null,
): ExplorerLink | null {
  if (lot.acquiredAt !== null) {
    if (!lot.arrival) return null;
    const explorer = NETWORK_BY_ID[lot.arrival.network].explorer;
    return {
      href: `${explorer.url}/tx/${encodeURIComponent(lot.arrival.transactionHash)}`,
      destination: `its arrival on ${explorer.name}`,
    };
  }
  if (!address) return null;
  const explorer = NETWORK_BY_ID[token.network].explorer;
  const holder = encodeURIComponent(address);
  return {
    href: token.tokenAddress
      ? `${explorer.url}/token/${encodeURIComponent(token.tokenAddress)}?a=${holder}`
      : `${explorer.url}/address/${holder}`,
    destination: `your ${tokenSymbol(token)} transfers on ${explorer.name}`,
  };
}

/** One Token on one Network; the timeline's lanes and the table's rows key on it. */
export function tokenKey(token: TokenLotsDto): string {
  return `${token.network}:${token.tokenAddress ?? "native"}`;
}

/**
 * One view per Token: upcoming soonest first, then all-long-term, then
 * undated; ties go to the larger value. Dates are read in the browser's time
 * zone.
 */
export function viewTokens(tokens: TokenLotsDto[], now: Date, address: string | null): TokenView[] {
  const views = tokens.map((token): TokenView => {
    const lots = (token.historyTooLong ? [] : token.lots).map((lot): LotView => {
      const countdown = lot.acquiredAt ? lotCountdown(lot.acquiredAt, now) : null;
      return {
        lot,
        countdown,
        status: lotStatus(countdown),
        explorerLink: lotExplorerLink(lot, token, address),
      };
    });
    const dated = lots.flatMap(l => (l.countdown ? [l.countdown] : []));
    const pending = dated
      .filter(c => !c.isLongTerm)
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .at(0);
    return {
      key: tokenKey(token),
      token,
      lots,
      group: pending ? "upcoming" : dated.length > 0 ? "longTerm" : "undated",
      next: pending ?? dated.at(0) ?? null,
    };
  });

  const daysLeft = (view: TokenView) =>
    view.group === "upcoming" ? (view.next?.daysLeft ?? 0) : 0;
  return views.sort(
    (a, b) =>
      GROUP_ORDER[a.group] - GROUP_ORDER[b.group] ||
      daysLeft(a) - daysLeft(b) ||
      b.token.tokenValue - a.token.tokenValue,
  );
}

/** Today's value per status; a too-long Token counts as undated at its whole value. */
export function sumsByStatus(views: TokenView[]): StatusSums {
  const sums: StatusSums = { longTerm: 0, soon: 0, later: 0, undated: 0 };
  for (const view of views) {
    if (view.token.historyTooLong) sums.undated += view.token.tokenValue;
    for (const { lot, status } of view.lots) sums[status] += lot.value;
  }
  return sums;
}

/** Every Lot with a Long-term date still ahead, soonest first; ties go to the larger value. */
export function upcomingLots(views: TokenView[]): UpcomingLot[] {
  return views
    .flatMap(view =>
      view.lots.flatMap((lotView, index) =>
        lotView.countdown && !lotView.countdown.isLongTerm
          ? [
              {
                ...lotView,
                countdown: lotView.countdown,
                key: `${view.key}:${index}`,
                token: view.token,
              },
            ]
          : [],
      ),
    )
    .sort((a, b) => a.countdown.daysLeft - b.countdown.daysLeft || b.lot.value - a.lot.value);
}

/** The share of a Lot's Holding period already served, as a whole percent. */
export function servedPercent(countdown: LotCountdown): number {
  const total = daysBetween(countdown.purchaseDate, countdown.longTermDate);
  return Math.round(((total - countdown.daysLeft) / total) * 100);
}

interface StatusLook {
  label: string;
  /** A Nuxt UI color, or a CSS color for the bar when the theme has none. */
  color: string;
  /** Text classes; the darker shade keeps the text readable on a light card. */
  text: string;
}

export const STATUS: Record<LotStatus, StatusLook> = {
  longTerm: {
    label: "Long-term now",
    color: "success",
    text: "text-emerald-700 dark:text-emerald-400",
  },
  soon: {
    label: `Within ${SOON_DAYS} days`,
    color: "warning",
    text: "text-amber-700 dark:text-amber-400",
  },
  later: { label: "Later", color: "neutral", text: "text-highlighted" },
  undated: { label: "No date", color: "var(--ui-text-dimmed)", text: "text-muted" },
};

export const STATUS_ORDER: readonly LotStatus[] = ["longTerm", "soon", "later", "undated"];

const DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

/** "Jan 11, 2027" for a calendar date. */
export function formatCalendarDate(date: CalendarDate): string {
  return DATE_FORMAT.format(new Date(`${date}T00:00:00Z`));
}

export function formatDaysLeft(days: number): string {
  return days === 1 ? "1 day left" : `${days} days left`;
}

export function countdownLabel(countdown: LotCountdown | null): string {
  if (!countdown) return "Date unknown";
  return countdown.isLongTerm ? "Long-term" : formatDaysLeft(countdown.daysLeft);
}

/** The Token's logo, or its symbol in a circle when the metadata has no logo. */
export function tokenAvatar(token: TokenLotsDto): AvatarProps {
  return {
    src: token.tokenMetadata.logo ?? undefined,
    alt: tokenSymbol(token),
    text: tokenSymbol(token).slice(0, 4),
    ui: { fallback: "text-[9px]" },
  };
}

/** Upstream metadata may lack a symbol or a name. */
export function tokenSymbol(token: TokenLotsDto): string {
  return token.tokenMetadata.symbol ?? "";
}

export function tokenName(token: TokenLotsDto): string {
  return token.tokenMetadata.name ?? token.tokenMetadata.symbol ?? "Unknown token";
}

export function networkName(network: NetworkId): string {
  return networkToNameMap[network] ?? network;
}
