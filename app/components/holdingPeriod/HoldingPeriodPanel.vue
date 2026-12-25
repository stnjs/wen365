<template>
  <LotsState
    :data="data"
    :error="error"
    :fetching="isFetching"
    :failed-at="errorUpdatedAt"
    card
    @retry="refetch()"
  >
    <template #loading>
      <UCard class="bg-default dark:bg-app-card border-muted shrink-0">
        <div class="flex flex-col gap-3">
          <USkeleton class="h-3 w-full rounded-full" />
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <USkeleton v-for="i in 4" :key="i" class="h-13" />
          </div>
        </div>
      </UCard>
      <UCard class="bg-default dark:bg-app-card border-muted shrink-0">
        <div class="space-y-4">
          <USkeleton v-for="i in 5" :key="i" class="h-10" />
        </div>
      </UCard>
    </template>

    <UCard class="bg-default dark:bg-app-card border-muted shrink-0">
      <HoldingPeriodBar :sums="sums" large />
    </UCard>
    <LotTimeline class="shrink-0" :upcoming="upcoming" :today="today" />
    <TokenLotsTable class="shrink-0" :views="views" />
  </LotsState>
</template>

<script setup lang="ts">
import { useNow } from "@vueuse/core";
import { useLots } from "~/composables/queries/useLots";
import HoldingPeriodBar from "~/components/holdingPeriod/HoldingPeriodBar.vue";
import TokenLotsTable from "~/components/holdingPeriod/TokenLotsTable.vue";
import LotTimeline from "~/components/holdingPeriod/LotTimeline.vue";
import LotsState from "~/components/holdingPeriod/LotsState.vue";
import { calendarDate, type CalendarDate } from "#shared/utils/holdingPeriod";
import {
  bucketSums,
  upcomingLots,
  viewTokens,
  type BucketSums,
  type TokenView,
  type UpcomingLot,
} from "~/components/holdingPeriod/holdingPeriodView";

interface HoldingPeriodPanelProps {
  address?: string | null;
  demo?: boolean;
}

const props = defineProps<HoldingPeriodPanelProps>();

// Days left change at midnight; a minute's delay is invisible.
const now = useNow({ interval: 60_000 });

const { data, error, isFetching, errorUpdatedAt, refetch } = useLots(
  computed<string | null | undefined>(() => props.address),
  { demo: computed<boolean>(() => props.demo ?? false) },
);

const views = computed<TokenView[]>(() => viewTokens(data.value?.tokens ?? [], now.value));
const sums = computed<BucketSums>(() => bucketSums(views.value));
const upcoming = computed<UpcomingLot[]>(() => upcomingLots(views.value));
const today = computed<CalendarDate>(() => calendarDate(now.value));
</script>
