<template>
  <ULink v-if="link" :to="link.href" target="_blank" raw :class="LOT_LINK_CLASS">
    <slot />
    <span class="sr-only">, view {{ link.destination }}, opens in a new tab</span>
  </ULink>
  <div v-else>
    <slot />
  </div>
</template>

<script setup lang="ts">
import { LOT_LINK_CLASS, type ExplorerLink } from "~/components/holdingPeriod/holdingPeriodView";

interface LotLinkProps {
  link: ExplorerLink | null;
}

defineProps<LotLinkProps>();
</script>
