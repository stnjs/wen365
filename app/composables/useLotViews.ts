import { useNow } from "@vueuse/core";
import { calendarDate, type CalendarDate } from "#shared/utils/holdingPeriod";
import { useLastFailure } from "~/composables/queries/refusedReads";
import { useLots } from "~/composables/queries/useLots";
import {
  sumsByStatus,
  upcomingLots,
  viewTokens,
  type StatusSums,
  type TokenView,
  type UpcomingLot,
} from "~/components/holdingPeriod/holdingPeriodView";

/** The Lots query, plus the views the dashboard card and the Holding period page draw from it. */
export function useLotViews(address: MaybeRef<string | null | undefined>, demo: MaybeRef<boolean>) {
  const query = useLots(address, { demo });

  // Days left change only at midnight. The clock ticks each minute, but `today`
  // changes value once a day, so the views over every Lot are rebuilt once a
  // day rather than every minute.
  const now = useNow({ interval: 60_000 });
  const today = computed<CalendarDate>(() => calendarDate(now.value));

  const views = computed<TokenView[]>(() =>
    viewTokens(
      query.data.value?.tokens ?? [],
      new Date(`${today.value}T12:00:00`),
      unref(address) ?? null,
    ),
  );
  const sums = computed<StatusSums>(() => sumsByStatus(views.value));
  const upcoming = computed<UpcomingLot[]>(() => upcomingLots(views.value));

  const lastFailure = useLastFailure(query, address);

  return { ...query, lastFailure, today, views, sums, upcoming };
}
