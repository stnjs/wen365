<template>
  <!-- From lg, h-0 with min-h-full takes the row's height from Asset Allocation,
       never from this card; narrower, the card stops at 420 px. -->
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
        <div class="flex items-baseline justify-between gap-4 mb-1.5">
          <h3 id="holding-period-next-up" class="text-sm font-medium text-highlighted">Next up</h3>
          <span v-if="upcoming.length" class="text-xs text-muted tabular-nums">
            {{ nextUp.length }} of {{ upcoming.length }}
            {{ upcoming.length === 1 ? "lot" : "lots" }}
          </span>
        </div>
        <!-- Three rows fit the card at every width; should they not, they scroll
             inside it, so the card keeps its height. The list clips its rows'
             slide-in, so it never turns scrollable while they settle. No shadow:
             UScrollArea checks for overflow only when the list scrolls. The
             scroll area reaches 8 px past the list on each side, the room each
             link's hover band needs. -->
        <UScrollArea v-if="upcoming.length" class="min-h-0 -mx-2 px-2">
          <ul
            data-testid="holding-period-next-up"
            class="border-t border-default divide-y divide-default overflow-y-clip"
          >
            <li
              v-for="(item, index) in nextUp"
              :key="item.key"
              class="animate-[slide-in-from-bottom-and-fade_300ms_ease-out_both] motion-reduce:animate-none"
              :class="ENTRY_DELAYS[index]"
            >
              <LotLink
                :link="item.explorerLink"
                class="flex items-center justify-between gap-4 -mx-2 px-2 py-1"
              >
                <UUser
                  :name="`${formatBalance(item.lot.amount)} ${tokenSymbol(item.token)}`"
                  :avatar="tokenAvatar(item.token)"
                  :ui="{
                    root: 'min-w-0',
                    wrapper: 'min-w-0',
                    name: 'flex items-center gap-1 tabular-nums',
                    description: 'truncate tabular-nums',
                  }"
                >
                  <template #name>
                    <span class="truncate">
                      {{ formatBalance(item.lot.amount) }} {{ tokenSymbol(item.token) }}
                    </span>
                    <LotLinkIcon v-if="item.explorerLink" />
                  </template>
                  <template #description>
                    <span class="text-default">{{ formatCurrency(item.lot.value) }}</span>
                    · {{ networkName(item.token.network) }}
                  </template>
                </UUser>
                <div class="shrink-0 text-end tabular-nums">
                  <div class="text-sm font-medium" :class="STATUS[item.status].text">
                    {{ formatDaysLeft(item.countdown.daysLeft) }}
                  </div>
                  <div class="text-xs text-muted">
                    {{ formatCalendarDate(item.countdown.longTermDate) }}
                  </div>
                </div>
              </LotLink>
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
import { useLotViews } from "~/composables/useLotViews";
import HoldingPeriodBar from "~/components/holdingPeriod/HoldingPeriodBar.vue";
import LotLink from "~/components/holdingPeriod/LotLink.vue";
import LotLinkIcon from "~/components/holdingPeriod/LotLinkIcon.vue";
import LotsState from "~/components/holdingPeriod/LotsState.vue";
import {
  STATUS,
  formatCalendarDate,
  formatDaysLeft,
  networkName,
  tokenAvatar,
  tokenSymbol,
  type UpcomingLot,
} from "~/components/holdingPeriod/holdingPeriodView";
import { formatBalance, formatCurrency } from "~/utils/numberFormatters";

interface HoldingPeriodCardProps {
  address?: string | null;
  demo?: boolean;
}

const props = defineProps<HoldingPeriodCardProps>();

const { data, error, isFetching, errorUpdatedAt, refetch, sums, upcoming } = useLotViews(
  computed<string | null | undefined>(() => props.address),
  computed<boolean>(() => props.demo ?? false),
);

const NEXT_UP_ROWS = 3;
const nextUp = computed<UpcomingLot[]>(() => upcoming.value.slice(0, NEXT_UP_ROWS));

// Rows slide in one after another, after the bar has started to fill.
const ENTRY_DELAYS = [
  "[animation-delay:500ms]",
  "[animation-delay:580ms]",
  "[animation-delay:660ms]",
];
</script>
