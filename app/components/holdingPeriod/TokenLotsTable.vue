<template>
  <UCard class="bg-default dark:bg-app-card border-muted" :ui="{ body: 'p-0 sm:p-0' }">
    <template #header>
      <div class="flex items-center justify-between gap-4">
        <div class="flex items-center gap-2">
          <UIcon name="i-lucide-hourglass" class="size-3.5 text-amber-400" />
          <h2 class="font-medium">All tokens</h2>
        </div>
        <span class="text-xs text-muted">Sorted by next long-term date</span>
      </div>
    </template>

    <UTable
      v-model:expanded="expanded"
      :data="views"
      :get-row-id="(view: TokenView) => view.key"
      :columns="columns"
      :column-visibility="isDesktop ? {} : { value: false, date: false }"
      :on-select="(_event: Event, row: Row<TokenView>) => row.toggleExpanded()"
      :ui="{
        root: 'overflow-x-hidden',
        tr: 'cursor-pointer data-[expanded=true]:bg-elevated/50',
        th: 'px-3 sm:px-6 whitespace-nowrap',
        td: 'px-3 sm:px-6',
      }"
    >
      <template #token-cell="{ row }">
        <UUser
          :name="tokenName(row.original.token)"
          :description="
            isDesktop
              ? networkName(row.original.token.network)
              : `${formatCurrency(row.original.token.tokenValue)} · ${networkName(row.original.token.network)}`
          "
          :avatar="tokenAvatar(row.original.token)"
          :ui="{ root: 'min-w-0', wrapper: 'min-w-0', name: 'truncate', description: 'truncate' }"
        />
      </template>

      <template #value-cell="{ row }">
        <div class="tabular-nums">
          <div class="font-medium text-highlighted">
            {{ formatCurrency(row.original.token.tokenValue) }}
          </div>
          <div class="text-xs">
            {{ formatBalance(row.original.token.tokenBalance) }}
            {{ tokenSymbol(row.original.token) }}
          </div>
        </div>
      </template>

      <template #date-cell="{ row }">
        <span class="tabular-nums">
          {{ row.original.next ? formatCalendarDate(row.original.next.longTermDate) : "–" }}
        </span>
      </template>

      <template #status-cell="{ row }">
        <UBadge
          variant="subtle"
          :color="rowStatus(row.original).color"
          :label="rowStatus(row.original).label"
          :class="rowStatus(row.original).text"
        />
      </template>

      <template #expand-cell="{ row }">
        <UButton
          color="neutral"
          variant="ghost"
          size="sm"
          square
          icon="i-lucide-chevron-down"
          :aria-label="`${row.getIsExpanded() ? 'Hide' : 'Show'} lots of ${tokenName(row.original.token)} on ${networkName(row.original.token.network)}`"
          :aria-expanded="row.getIsExpanded()"
          :ui="{
            leadingIcon: [
              'transition-transform duration-200 motion-reduce:transition-none',
              row.getIsExpanded() && 'rotate-180',
            ],
          }"
          @click.stop="row.toggleExpanded()"
        />
      </template>

      <template #expanded="{ row }">
        <div class="space-y-1 py-0.5 md:ps-10 whitespace-normal">
          <p v-if="row.original.token.historyTooLong" class="py-1.5 text-sm text-muted">
            More than 10,000 transfers on {{ networkName(row.original.token.network) }}, so lots
            can’t be worked out.
          </p>
          <LotLink
            v-for="(lotView, index) in row.original.lots"
            :key="index"
            :link="lotView.explorerLink"
            class="flex flex-col gap-1.5 -mx-2 px-2 py-1.5 animate-[slide-in-from-top-and-fade_200ms_ease-out_both] motion-reduce:animate-none"
            :class="ENTRY_DELAYS[Math.min(index, ENTRY_DELAYS.length - 1)]"
          >
            <div class="flex justify-between gap-4 text-sm">
              <span>
                <span class="font-medium text-highlighted tabular-nums">
                  {{ formatBalance(lotView.lot.amount) }}
                  {{ tokenSymbol(row.original.token) }}
                </span>
                {{ " " }}
                <span class="text-muted tabular-nums">{{ formatCurrency(lotView.lot.value) }}</span>
              </span>
              <span class="shrink-0 font-medium tabular-nums" :class="STATUS[lotView.status].text">
                {{ countdownLabel(lotView.countdown) }}
              </span>
            </div>
            <template v-if="lotView.countdown">
              <LotProgress
                :percent="servedPercent(lotView.countdown)"
                :color="STATUS[lotView.status].color"
              />
              <div class="flex flex-wrap justify-between gap-x-4 text-xs text-muted tabular-nums">
                <span>
                  {{ formatCalendarDate(lotView.countdown.purchaseDate) }} ·
                  {{
                    lotView.lot.origin === "bridge"
                      ? "carried across networks"
                      : "arrived by transfer"
                  }}
                  <UIcon
                    v-if="lotView.explorerLink"
                    name="i-lucide-external-link"
                    class="size-3 align-[-0.125em]"
                    aria-hidden="true"
                  />
                </span>
                <span>
                  Long-term {{ lotView.countdown.isLongTerm ? "since" : "on" }}
                  {{ formatCalendarDate(lotView.countdown.longTermDate) }}
                </span>
              </div>
            </template>
            <p v-else class="text-xs text-muted">
              Not explained by transfer history
              <UIcon
                v-if="lotView.explorerLink"
                name="i-lucide-external-link"
                class="size-3 align-[-0.125em]"
                aria-hidden="true"
              />
            </p>
          </LotLink>
        </div>
      </template>
    </UTable>

    <template #footer>
      <p class="text-xs text-muted">
        Dates come from when tokens arrived in this wallet. Tokens bought on an exchange count from
        the day you withdrew them, and a swap starts a new period. Not financial or tax advice.
      </p>
    </template>
  </UCard>
</template>

<script setup lang="ts">
import type { Row } from "@tanstack/vue-table";
import type { TableColumn } from "@nuxt/ui";
import { breakpointsTailwind, useBreakpoints } from "@vueuse/core";
import LotLink from "~/components/holdingPeriod/LotLink.vue";
import LotProgress from "~/components/holdingPeriod/LotProgress.vue";
import {
  STATUS,
  formatCalendarDate,
  formatDaysLeft,
  lotStatus,
  networkName,
  servedPercent,
  tokenAvatar,
  tokenName,
  tokenSymbol,
  type TokenView,
} from "~/components/holdingPeriod/holdingPeriodView";
import type { LotCountdown } from "#shared/utils/holdingPeriod";
import { formatBalance, formatCurrency } from "~/utils/numberFormatters";

interface TokenLotsTableProps {
  views: TokenView[];
}

const props = defineProps<TokenLotsTableProps>();

// The first Token opens with its Lots showing, so the page shows what a row
// holds. Rows are keyed by Token, so it stays open when the order changes.
const expanded = ref<Record<string, boolean>>(props.views[0] ? { [props.views[0].key]: true } : {});

const isDesktop = useBreakpoints(breakpointsTailwind).greaterOrEqual("md");

interface RowStatus {
  label: string;
  color: "success" | "warning" | "neutral";
  text: string;
}

function countdownLabel(countdown: LotCountdown | null): string {
  if (!countdown) return "Date unknown";
  return countdown.isLongTerm ? "Long-term" : formatDaysLeft(countdown.daysLeft);
}

function rowStatus(view: TokenView): RowStatus {
  if (view.token.historyTooLong) return { label: "History too long", color: "neutral", text: "" };
  const label = countdownLabel(view.next);
  switch (lotStatus(view.next)) {
    case "longTerm":
      return { label, color: "success", text: STATUS.longTerm.text };
    case "soon":
      return { label, color: "warning", text: STATUS.soon.text };
    default:
      return { label, color: "neutral", text: "" };
  }
}

const ENTRY_DELAYS = [
  "[animation-delay:0ms]",
  "[animation-delay:40ms]",
  "[animation-delay:80ms]",
  "[animation-delay:120ms]",
  "[animation-delay:160ms]",
];

const alignEnd = { class: { th: "text-end", td: "text-end" } };
const columns: TableColumn<TokenView>[] = [
  { id: "token", header: "Token", meta: { class: { td: "max-w-0 w-full" } } },
  { id: "value", header: "Value", meta: alignEnd },
  { id: "date", header: "Long-term date", meta: alignEnd },
  // On a phone the badge drops its start padding, leaving the Token cell's end
  // padding as the gap: a five-figure value with cents keeps its Network whole at
  // 390 px, and narrower phones fall back to the ellipsis.
  {
    id: "status",
    header: "Status",
    meta: { class: { th: "text-end", td: "text-end ps-0 sm:ps-6" } },
  },
  { id: "expand", header: "", meta: { class: { td: "w-10 ps-0! text-end" } } },
];
</script>
