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

    <div v-if="props.isLoading" data-testid="holdings-loading" class="space-y-3" aria-busy="true">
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

    <ul v-else class="divide-y divide-default -my-2" aria-label="Tokens by next long-term date">
      <li v-for="row in rows" :key="row.key" class="py-2">
        <button
          type="button"
          class="w-full flex flex-col items-start gap-0.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3 text-left rounded-md px-1 py-1 hover:bg-elevated/50"
          :aria-expanded="expanded.has(row.key)"
          :aria-controls="`lots-${row.key}`"
          @click="toggle(row.key)"
        >
          <span class="flex items-center gap-2 min-w-0 max-w-full">
            <UIcon
              :name="expanded.has(row.key) ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'"
              class="size-4 shrink-0 text-dimmed"
            />
            <span class="font-medium truncate" data-testid="row-symbol">{{
              row.token.tokenMetadata.symbol ?? "Unknown"
            }}</span>
            <span class="text-xs text-dimmed shrink-0">{{
              networkToNameMap[row.token.network]
            }}</span>
          </span>
          <span
            class="pl-6 sm:pl-0 text-xs sm:text-sm text-muted sm:text-right"
            data-testid="row-summary"
          >
            {{ summary(row) }}
          </span>
        </button>

        <div v-if="expanded.has(row.key)" :id="`lots-${row.key}`" class="mt-2 pl-6">
          <p v-if="row.token.historyTooLong" class="text-sm text-muted">
            History too long: this Network has too many transfers to date these Lots.
          </p>
          <div v-else class="overflow-x-auto">
            <!-- Fixed column widths keep the columns of every expanded Token aligned; below
                 sm the value sits under the amount so the table fits a phone. -->
            <table class="w-full table-fixed text-sm">
              <thead class="text-xs text-dimmed">
                <tr>
                  <th scope="col" class="w-[45%] sm:w-[28%] text-left font-normal py-1 pr-3">
                    Purchase date
                  </th>
                  <th scope="col" class="w-[30%] sm:w-[17%] text-right font-normal py-1 pr-3">
                    Amount
                  </th>
                  <th
                    scope="col"
                    class="sm:w-[18%] text-right font-normal py-1 pr-3 hidden sm:table-cell"
                  >
                    Value today
                  </th>
                  <th
                    scope="col"
                    class="sm:w-[21%] text-left font-normal py-1 pl-3 pr-3 hidden sm:table-cell"
                  >
                    Long-term date
                  </th>
                  <th scope="col" class="w-[25%] sm:w-[16%] text-right font-normal py-1">
                    Days left
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(lotRow, i) in row.lots" :key="i" data-testid="lot-row">
                  <td class="py-1 pr-3">
                    <span class="block">
                      {{
                        lotRow.countdown
                          ? formatCalendarDate(lotRow.countdown.purchaseDate)
                          : "Date unknown"
                      }}
                    </span>
                    <span class="block text-xs text-dimmed">{{
                      ORIGIN_LABEL[lotRow.lot.origin]
                    }}</span>
                  </td>
                  <td class="py-1 pr-3 text-right tabular-nums">
                    <span class="block">{{ formatBalance(lotRow.lot.amount) }}</span>
                    <span class="block text-xs text-dimmed sm:hidden">{{
                      formatValue(lotRow.lot.value)
                    }}</span>
                  </td>
                  <td class="py-1 pr-3 text-right tabular-nums hidden sm:table-cell">
                    {{ formatValue(lotRow.lot.value) }}
                  </td>
                  <td class="py-1 pl-3 pr-3 hidden sm:table-cell">
                    {{ lotRow.countdown ? formatCalendarDate(lotRow.countdown.longTermDate) : "—" }}
                  </td>
                  <td class="py-1 text-right tabular-nums whitespace-nowrap">
                    <UBadge
                      v-if="lotRow.countdown?.isLongTerm"
                      color="success"
                      variant="subtle"
                      size="sm"
                    >
                      Long-term
                    </UBadge>
                    <span v-else-if="lotRow.countdown">{{
                      daysLabel(lotRow.countdown.daysLeft)
                    }}</span>
                    <span v-else class="text-dimmed">—</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </li>
    </ul>
  </UCard>
</template>

<script setup lang="ts">
import { networkToNameMap } from "~/components/portfolio/AssetsTable/config";
import { buildHoldingRows, formatCalendarDate, ORIGIN_LABEL, type HoldingRow } from "./holdingRows";

interface HoldingPeriodCardProps {
  holdings?: HoldingsDto;
  isLoading?: boolean;
  isError?: boolean;
  isUnauthorized?: boolean;
}

const props = defineProps<HoldingPeriodCardProps>();
const emit = defineEmits<{ retry: [] }>();

const expanded = ref<Set<string>>(new Set());

// Dates are read in the browser's time zone (ADR-0007).
const rows = computed<HoldingRow[]>(() =>
  buildHoldingRows(props.holdings?.tokens ?? [], new Date()),
);

function formatValue(value: number): string {
  return formatCurrency(value, { minimumFractionDigits: 2 });
}

function daysLabel(days: number): string {
  return days === 1 ? "1 day" : `${days} days`;
}

function summary(row: HoldingRow): string {
  if (row.token.historyTooLong) return "History too long";
  if (row.next) {
    return `Long-term ${formatCalendarDate(row.next.longTermDate)} · ${daysLabel(row.next.daysLeft)}`;
  }
  if (row.group === 1) return "All dated Lots long-term";
  return "Date unknown";
}

function toggle(key: string): void {
  const next = new Set(expanded.value);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  expanded.value = next;
}
</script>
