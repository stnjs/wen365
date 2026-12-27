<template>
  <ULink
    v-if="explorer"
    :to="explorer.href"
    target="_blank"
    raw
    class="rounded-md hover:bg-elevated/50 outline-primary/25 focus-visible:outline-3 -outline-offset-3"
  >
    <slot />
    <span class="sr-only">, view {{ explorer.shows }}, opens in a new tab</span>
  </ULink>
  <div v-else>
    <slot />
  </div>
</template>

<script setup lang="ts">
import type { ExplorerLink } from "~/components/holdingPeriod/holdingPeriodView";

interface LotLinkProps {
  explorer: ExplorerLink | null;
}

defineProps<LotLinkProps>();
</script>
