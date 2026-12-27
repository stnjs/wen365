<template>
  <div v-if="view" class="bg-black border border-zinc-800 rounded-xl p-4 shadow-2xl space-y-4">
    <div v-for="(item, index) in view.lots.slice(0, 3)" :key="index" class="space-y-1.5">
      <div class="flex justify-between gap-4 text-xs tabular-nums">
        <span class="text-default font-medium">
          {{ formatBalance(item.lot.amount) }} {{ tokenSymbol(view.token) }}
        </span>
        <span class="font-medium" :class="STATUS[item.status].text">
          {{ countdownLabel(item.countdown) }}
        </span>
      </div>
      <LotProgress
        v-if="item.countdown"
        :percent="servedPercent(item.countdown)"
        :color="STATUS[item.status].color"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { useLotViews } from "~/composables/useLotViews";
import LotProgress from "~/components/holdingPeriod/LotProgress.vue";
import {
  STATUS,
  countdownLabel,
  servedPercent,
  tokenSymbol,
  type TokenView,
} from "~/components/holdingPeriod/holdingPeriodView";
import { formatBalance } from "~/utils/numberFormatters";

const { views } = useLotViews(null, true);
const view = computed<TokenView | undefined>(() => views.value[0]);
</script>
