<template>
  <template v-if="views">
    <UCard class="bg-app-card border-muted shrink-0">
      <HoldingPeriodBar :sums="sums" large />
    </UCard>
    <LotTimeline class="shrink-0" :upcoming="upcoming" :today="today" />
    <TokenLotsTable class="shrink-0" :views="views" />
  </template>
</template>

<script setup lang="ts">
import { useNow } from "@vueuse/core";
import { useLots } from "~/composables/queries/useLots";
import HoldingPeriodBar from "~/components/holdingPeriod/HoldingPeriodBar.vue";
import TokenLotsTable from "~/components/holdingPeriod/TokenLotsTable.vue";
import LotTimeline from "~/components/holdingPeriod/LotTimeline.vue";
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

const { data } = useLots(
  computed<string | null | undefined>(() => props.address),
  { demo: computed<boolean>(() => props.demo ?? false) },
);

const views = computed<TokenView[] | null>(() =>
  data.value ? viewTokens(data.value.tokens, now.value) : null,
);
const sums = computed<BucketSums>(() => bucketSums(views.value ?? []));
const upcoming = computed<UpcomingLot[]>(() => upcomingLots(views.value ?? []));
const today = computed<CalendarDate>(() => calendarDate(now.value));
</script>
