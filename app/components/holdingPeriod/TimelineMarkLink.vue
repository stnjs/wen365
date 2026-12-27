<template>
  <UDropdownMenu
    v-if="items.length > 1"
    :items="items"
    :content="{ align: 'start' }"
    external-icon="i-lucide-external-link"
  >
    <button type="button" class="cursor-pointer" :class="LOT_LINK_CLASS">
      <slot :linked="true" />
      <span class="sr-only">, choose a lot to view its arrival</span>
    </button>
    <template #item-label="{ item }">
      {{ item.label
      }}<span class="sr-only">, view {{ item.link.destination }}, opens in a new tab</span>
    </template>
  </UDropdownMenu>
  <LotLink v-else :link="items[0]?.link ?? null">
    <slot :linked="items.length > 0" />
  </LotLink>
</template>

<script setup lang="ts">
import type { DropdownMenuItem } from "@nuxt/ui";
import LotLink from "~/components/holdingPeriod/LotLink.vue";
import {
  LOT_LINK_CLASS,
  formatCalendarDate,
  tokenSymbol,
  type ExplorerLink,
  type UpcomingLot,
} from "~/components/holdingPeriod/holdingPeriodView";
import { formatBalance, formatCurrency } from "~/utils/numberFormatters";

interface TimelineMarkLinkProps {
  /** The mark's Lots, soonest first. */
  lots: UpcomingLot[];
}

interface LotItem extends DropdownMenuItem {
  link: ExplorerLink;
}

const props = defineProps<TimelineMarkLinkProps>();

const items = computed<LotItem[]>(() =>
  props.lots.flatMap(({ lot, token, countdown, explorerLink }) =>
    explorerLink
      ? [
          {
            label: `${formatBalance(lot.amount)} ${tokenSymbol(token)} · ${formatCurrency(lot.value)}`,
            description: `Long-term on ${formatCalendarDate(countdown.longTermDate)}`,
            to: explorerLink.href,
            target: "_blank",
            link: explorerLink,
          },
        ]
      : [],
  ),
);
</script>
