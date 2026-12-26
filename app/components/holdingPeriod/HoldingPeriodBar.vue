<template>
  <UProgressGroup
    :items="items"
    :max="total"
    :size="large ? 'lg' : 'md'"
    :ui="{
      root: 'gap-3',
      base: 'gap-0.5 bg-transparent',
      list: 'grid grid-cols-2 sm:grid-cols-4 gap-3',
    }"
  >
    <template #item="{ item }">
      <div class="min-w-0">
        <div class="text-xs text-muted">{{ item.label }}</div>
        <div
          class="font-semibold tabular-nums"
          :class="[item.text, large ? 'text-2xl' : 'text-lg/6']"
        >
          {{ item.amount }}
        </div>
      </div>
    </template>
  </UProgressGroup>
</template>

<script setup lang="ts">
import type { ProgressGroupItem } from "@nuxt/ui";
import {
  STATUS,
  STATUS_ORDER,
  USD_CENTS,
  type StatusSums,
} from "~/components/holdingPeriod/holdingPeriodView";
import { formatCurrency } from "~/utils/numberFormatters";

interface HoldingPeriodBarProps {
  sums: StatusSums;
  large?: boolean;
}

const props = defineProps<HoldingPeriodBarProps>();

const filled = ref<boolean>(false);

const total = computed<number>(() => STATUS_ORDER.reduce((sum, key) => sum + props.sums[key], 0));

const items = computed<ProgressGroupItem[]>(() =>
  STATUS_ORDER.map((key, index) => ({
    slot: "item",
    // The group also gives each segment `label` as its accessible name.
    label: STATUS[key].label,
    amount: formatCurrency(props.sums[key], USD_CENTS),
    text: STATUS[key].text,
    color: STATUS[key].color,
    value: filled.value ? props.sums[key] : 0,
    ui: { segment: `duration-500 motion-reduce:delay-0 ${DELAYS[index]}` },
  })),
);

// Segments start empty and fill left to right once; the theme drops the
// transition under reduced motion, so they then appear filled at once.
const DELAYS = ["delay-0", "delay-150", "delay-300", "delay-450"];

onMounted(() => {
  // Two frames: the first paints the empty segments, so the second's widths
  // transition instead of appearing filled.
  requestAnimationFrame(() => requestAnimationFrame(() => (filled.value = true)));
});
</script>
