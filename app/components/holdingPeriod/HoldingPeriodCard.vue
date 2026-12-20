<template>
  <UCard class="bg-app-card border-muted">
    <template #header>
      <div class="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <div class="flex items-center gap-2 whitespace-nowrap">
          <UIcon name="i-lucide-hourglass" class="size-3.5 text-amber-400" />
          <h2 class="font-medium">Holding-period tracker</h2>
        </div>
        <span class="text-xs text-dimmed">FIFO per Token · long-term after one year</span>
      </div>
    </template>

    <div v-if="props.isLoading" data-testid="lots-loading" class="space-y-3" aria-busy="true">
      <USkeleton v-for="n in 4" :key="n" class="h-10 w-full" />
    </div>

    <div v-else-if="props.isUnauthorized" class="py-6 text-sm text-muted">
      Your Session has ended. Connect your wallet again to view your Lots.
    </div>

    <div v-else-if="props.isError" class="py-6 flex flex-col items-start gap-3">
      <p class="text-sm text-muted">Your Lots could not be loaded.</p>
      <UButton
        color="neutral"
        variant="outline"
        size="sm"
        icon="i-lucide-refresh-cw"
        @click="emit('retry')"
      >
        Retry
      </UButton>
    </div>

    <p v-else-if="rows.length === 0" class="py-6 text-sm text-muted">No Tokens to track yet.</p>

    <UAccordion
      v-else
      type="multiple"
      :items="rows"
      value-key="key"
      :ui="{ root: '-my-2', trigger: 'py-2.5 gap-3', label: 'flex-1 min-w-0', body: 'pb-3' }"
    >
      <template #default="{ item: row }">
        <span
          class="flex flex-col items-start gap-0.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
        >
          <span class="flex items-center gap-2 min-w-0 max-w-full">
            <span class="truncate" data-testid="row-symbol">{{
              row.token.tokenMetadata.symbol ?? "Unknown"
            }}</span>
            <span class="text-xs font-normal text-dimmed shrink-0">{{
              networkToNameMap[row.token.network]
            }}</span>
          </span>
          <span
            class="text-xs sm:text-sm font-normal text-muted sm:text-end"
            data-testid="row-summary"
          >
            {{ summary(row) }}
          </span>
        </span>
      </template>

      <template #body="{ item: row }">
        <p v-if="row.token.historyTooLong" class="text-muted">
          History too long: this Network has too many transfers to date these Lots.
        </p>
        <!-- Fixed column widths keep the columns of every expanded Token aligned; below
             sm the value sits under the amount and the Long-term date under the days
             left, so the table fits a phone. -->
        <UTable
          v-else
          :data="row.lots"
          :columns="columns"
          :ui="{
            base: 'table-fixed',
            th: 'px-2 py-1 first:ps-0 last:pe-0 text-xs font-normal text-dimmed',
            td: 'px-2 py-1.5 first:ps-0 last:pe-0 text-default whitespace-normal',
          }"
        >
          <template #purchaseDate-cell="{ row: lotRow }">
            <span class="block">
              {{
                lotRow.original.countdown
                  ? formatCalendarDate(lotRow.original.countdown.purchaseDate)
                  : "Date unknown"
              }}
            </span>
            <span class="block text-xs text-dimmed">{{
              ORIGIN_LABEL[lotRow.original.lot.origin]
            }}</span>
          </template>
          <template #amount-cell="{ row: lotRow }">
            <span class="block">{{ formatBalance(lotRow.original.lot.amount) }}</span>
            <span class="block text-xs text-dimmed sm:hidden">{{
              formatValue(lotRow.original.lot.value)
            }}</span>
          </template>
          <template #value-cell="{ row: lotRow }">
            {{ formatValue(lotRow.original.lot.value) }}
          </template>
          <template #longTermDate-cell="{ row: lotRow }">
            {{
              lotRow.original.countdown
                ? formatCalendarDate(lotRow.original.countdown.longTermDate)
                : "—"
            }}
          </template>
          <template #daysLeft-cell="{ row: lotRow }">
            <template v-if="lotRow.original.countdown">
              <UBadge
                v-if="lotRow.original.countdown.isLongTerm"
                color="success"
                variant="subtle"
                size="sm"
              >
                Long-term
              </UBadge>
              <span v-else>{{ daysLabel(lotRow.original.countdown.daysLeft) }}</span>
              <span class="block text-xs text-dimmed sm:hidden">{{
                formatCalendarDate(lotRow.original.countdown.longTermDate)
              }}</span>
            </template>
            <span v-else class="text-dimmed">—</span>
          </template>
        </UTable>
      </template>
    </UAccordion>

    <p class="mt-4 text-xs text-dimmed">Not financial or tax advice.</p>
  </UCard>
</template>

<script setup lang="ts">
import type { TableColumn } from "@nuxt/ui";
import { networkToNameMap } from "~/components/portfolio/AssetsTable/config";
import {
  buildTokenRows,
  formatCalendarDate,
  ORIGIN_LABEL,
  type LotRow,
  type TokenRow,
} from "./tokenRows";

interface HoldingPeriodCardProps {
  lots?: LotsDto;
  isLoading?: boolean;
  isError?: boolean;
  isUnauthorized?: boolean;
}

const props = defineProps<HoldingPeriodCardProps>();
const emit = defineEmits<{ retry: [] }>();

// Dates are read in the browser's time zone (ADR-0007). The rows follow the
// local calendar day, so a dashboard left open moves its countdowns on at
// midnight, and the minute-by-minute clock alone rebuilds nothing.
const now = useNow({ interval: 60_000 });
const today = computed(() => calendarDate(now.value));
const rows = computed<TokenRow[]>(() =>
  buildTokenRows(props.lots?.tokens ?? [], new Date(`${today.value}T12:00:00`)),
);

const NUMERIC = "text-end tabular-nums";
const WIDE_ONLY = "hidden sm:table-cell";

const columns: TableColumn<LotRow>[] = [
  {
    id: "purchaseDate",
    header: "Purchase date",
    meta: { class: { th: "w-[40%] sm:w-[28%]" } },
  },
  {
    id: "amount",
    header: "Amount",
    meta: { class: { th: `w-[30%] sm:w-[17%] ${NUMERIC}`, td: NUMERIC } },
  },
  {
    id: "value",
    header: "Value today",
    meta: { class: { th: `sm:w-[18%] ${NUMERIC} ${WIDE_ONLY}`, td: `${NUMERIC} ${WIDE_ONLY}` } },
  },
  {
    id: "longTermDate",
    header: "Long-term date",
    meta: { class: { th: `sm:w-[21%] ${WIDE_ONLY}`, td: WIDE_ONLY } },
  },
  {
    id: "daysLeft",
    header: "Days left",
    meta: {
      class: { th: `w-[30%] sm:w-[16%] ${NUMERIC}`, td: `${NUMERIC} whitespace-nowrap` },
    },
  },
];

function formatValue(value: number): string {
  return formatCurrency(value, { minimumFractionDigits: 2 });
}

function daysLabel(days: number): string {
  return days === 1 ? "1 day" : `${days} days`;
}

function summary(row: TokenRow): string {
  if (row.token.historyTooLong) return "History too long";
  if (row.next) {
    return `Long-term ${formatCalendarDate(row.next.longTermDate)} · ${daysLabel(row.next.daysLeft)}`;
  }
  if (row.group === "long-term") return "All dated Lots long-term";
  return "Date unknown";
}
</script>
