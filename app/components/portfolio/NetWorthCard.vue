<template>
  <UCard class="bg-app-card border-muted relative overflow-hidden">
    <div class="p-8 flex flex-col justify-between min-h-50 relative z-10">
      <div>
        <span class="text-xs font-medium text-dimmed uppercase tracking-wider"
          >Total Net Worth</span
        >
        <div class="text-4xl text-default font-semibold tracking-tight mt-1 mb-2">
          <USkeleton v-if="props.totalValue === undefined" class="h-10 w-40" />
          <template v-else>
            <span>{{ dollars }}</span
            ><span v-if="cents" class="text-2xl">.{{ cents }}</span>
          </template>
        </div>
        <div class="flex items-center gap-2">
          <UBadge
            v-if="hasChange"
            :color="isPositive ? 'success' : 'error'"
            variant="subtle"
            size="lg"
          >
            <UIcon
              :name="isPositive ? 'i-lucide-trending-up' : 'i-lucide-trending-down'"
              class="size-5 mr-0.5"
            />
            {{ isPositive ? "+" : "" }}{{ formatCurrency(props.valueChange24h!) }} ({{
              Math.abs(props.valueChangePercent24h!).toFixed(2)
            }}%)
          </UBadge>
          <span class="text-xs font-medium text-dimmed uppercase tracking-wider">24h</span>
        </div>
      </div>
    </div>
    <div class="absolute inset-0 bg-grid-sm pointer-events-none" />
  </UCard>
</template>

<script setup lang="ts">
interface NetWorthCardProps {
  totalValue?: number;
  valueChange24h?: number | null;
  valueChangePercent24h?: number | null;
}

const props = defineProps<NetWorthCardProps>();

// Split the shared format at its decimal point so the total follows the same
// rule as every other dollar value: no cents part when they round to zero.
const totalParts = computed<string[]>(() => formatCurrency(props.totalValue ?? 0).split("."));
const dollars = computed<string>(() => totalParts.value[0] ?? "");
const cents = computed<string | undefined>(() => totalParts.value[1]);

const hasChange = computed<boolean>(
  () => props.valueChange24h != null && props.valueChangePercent24h != null,
);
const isPositive = computed<boolean>(() => (props.valueChange24h ?? 0) >= 0);
</script>
