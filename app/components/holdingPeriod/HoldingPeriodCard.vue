<template>
  <!-- From lg, h-0 with min-h-full takes the row's height from Asset Allocation,
       never from this card; narrower, the card stops at 420 px. Either way a
       long Next up list scrolls inside while the header and bar stay. -->
  <UCard
    class="bg-default dark:bg-app-card border-muted flex flex-col max-h-105 lg:max-h-none lg:h-0 lg:min-h-full"
    :ui="{ body: 'flex-1 min-h-0 flex flex-col gap-4 sm:py-5' }"
  >
    <template #header>
      <div class="flex items-center justify-between h-6">
        <div class="flex items-center gap-2">
          <UIcon name="i-lucide-hourglass" class="size-3.5 text-amber-400" />
          <span class="font-medium">Holding-period tracker</span>
        </div>
        <UButton
          to="/holding-period"
          label="View all"
          color="neutral"
          variant="ghost"
          size="sm"
          trailing-icon="i-lucide-arrow-right"
          class="group -me-2.5"
          :ui="{
            trailingIcon:
              'transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none',
          }"
        />
      </div>
    </template>

    <LotsState
      :data="data"
      :error="error"
      :fetching="isFetching"
      :failed-at="errorUpdatedAt"
      @retry="refetch()"
    >
      <template #loading>
        <div data-testid="holding-period-loading" class="flex flex-col gap-4">
          <USkeleton class="h-2 w-full rounded-full" />
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <USkeleton v-for="i in 4" :key="i" class="h-10" />
          </div>
          <div class="space-y-4">
            <USkeleton v-for="i in 3" :key="i" class="h-5" />
          </div>
        </div>
      </template>

      <HoldingPeriodBar :sums="sums" />

      <section class="flex-1 min-h-0 flex flex-col" aria-labelledby="holding-period-next-up">
        <h3 id="holding-period-next-up" class="text-sm font-medium text-highlighted mb-1.5">
          Next up
        </h3>
        <!-- The shadow fades the list's edge while more rows sit beyond it. -->
        <UScrollArea v-if="upcoming.length" shadow class="min-h-0 border-t border-default">
          <ul data-testid="holding-period-next-up" class="divide-y divide-default">
            <li
              v-for="(item, index) in upcoming"
              :key="item.key"
              class="flex items-center justify-between gap-4 py-2 text-sm animate-[slide-in-from-bottom-and-fade_300ms_ease-out_both] motion-reduce:animate-none"
              :class="ENTRY_DELAYS[Math.min(index, ENTRY_DELAYS.length - 1)]"
            >
              <span class="flex-1 min-w-0 truncate">
                <span class="font-medium text-highlighted tabular-nums">
                  {{ formatBalance(item.lot.amount) }} {{ tokenSymbol(item.token) }}
                </span>
                {{ " " }}
                <span class="text-xs text-muted">{{ networkName(item.token.network) }}</span>
              </span>
              <span class="hidden sm:block text-muted tabular-nums">
                {{ formatCalendarDate(item.countdown.longTermDate) }}
              </span>
              <span
                class="sm:w-28 shrink-0 text-end font-medium tabular-nums"
                :class="STATUS[item.status].text"
              >
                {{ formatDaysLeft(item.countdown.daysLeft) }}
              </span>
            </li>
          </ul>
        </UScrollArea>
        <UEmpty
          v-else
          variant="naked"
          size="sm"
          class="flex-1"
          icon="i-lucide-circle-check"
          title="Every dated lot is long-term"
          description="Nothing is waiting on a date right now."
        />
      </section>
    </LotsState>
  </UCard>
</template>

<script setup lang="ts">
import { useNow } from "@vueuse/core";
import { useLots } from "~/composables/queries/useLots";
import HoldingPeriodBar from "~/components/holdingPeriod/HoldingPeriodBar.vue";
import LotsState from "~/components/holdingPeriod/LotsState.vue";
import {
  STATUS,
  bucketSums,
  formatCalendarDate,
  formatDaysLeft,
  networkName,
  tokenSymbol,
  upcomingLots,
  viewTokens,
  type BucketSums,
  type TokenView,
  type UpcomingLot,
} from "~/components/holdingPeriod/holdingPeriodView";
import { formatBalance } from "~/utils/numberFormatters";

interface HoldingPeriodCardProps {
  address?: string | null;
  demo?: boolean;
}

const props = defineProps<HoldingPeriodCardProps>();

// Days left change at midnight; a minute's delay is invisible.
const now = useNow({ interval: 60_000 });

const { data, error, isFetching, errorUpdatedAt, refetch } = useLots(
  computed<string | null | undefined>(() => props.address),
  { demo: computed<boolean>(() => props.demo ?? false) },
);

const views = computed<TokenView[]>(() => viewTokens(data.value?.tokens ?? [], now.value));
const sums = computed<BucketSums>(() => bucketSums(views.value));
const upcoming = computed<UpcomingLot[]>(() => upcomingLots(views.value));

// Rows slide in one after another; past the sixth, which sits below the fold of
// a full card, the rest share the last delay instead of trailing for seconds.
const ENTRY_DELAYS = [
  "[animation-delay:500ms]",
  "[animation-delay:580ms]",
  "[animation-delay:660ms]",
  "[animation-delay:740ms]",
  "[animation-delay:820ms]",
  "[animation-delay:900ms]",
];
</script>
