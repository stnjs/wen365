<template>
  <ULink
    v-if="link"
    :to="link.href"
    target="_blank"
    raw
    class="rounded-md hover:bg-elevated/50 outline-primary/25 focus-visible:outline-3 -outline-offset-3"
  >
    <slot />
    <span class="sr-only">, view {{ link.destination }}, opens in a new tab</span>
  </ULink>
  <div v-else>
    <slot />
  </div>
</template>

<script setup lang="ts">
import type { ExplorerLink } from "~/components/holdingPeriod/holdingPeriodView";

interface LotLinkProps {
  link: ExplorerLink | null;
}

defineProps<LotLinkProps>();
</script>
