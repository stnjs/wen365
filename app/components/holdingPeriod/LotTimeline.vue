<template>
  <UCard class="bg-default dark:bg-app-card border-muted">
    <template #header>
      <h2 class="font-medium">Upcoming long-term dates</h2>
    </template>

    <UEmpty
      v-if="!marks.length"
      variant="naked"
      size="sm"
      icon="i-lucide-circle-check"
      title="Every dated lot is long-term"
      description="Nothing is waiting on a date right now."
    />

    <!-- Narrow screens: a list. Wide screens: a time axis, which Nuxt UI has no component for. -->
    <UTimeline
      v-else-if="!isDesktop"
      :items="items"
      size="3xs"
      color="neutral"
      :ui="{ wrapper: '-mt-1 pb-5' }"
    >
      <template #wrapper="{ item }">
        <TimelineMarkLink
          v-slot="{ linked }"
          :lots="item.mark.lots"
          class="block w-[calc(100%+1rem)] -mx-2 px-2 py-1 -my-1 text-start text-sm"
        >
          <span class="flex justify-between gap-3 font-medium text-highlighted">
            <span>
              {{ formatMarkDate(item.mark, true) }}
              <LotLinkIcon v-if="linked" />
            </span>
            <span class="shrink-0" :class="STATUS[item.mark.status].text">
              {{ formatMarkDaysLeft(item.mark) }}
            </span>
          </span>
          <span class="flex justify-between gap-3 text-default tabular-nums">
            <span>{{ formatBalance(item.mark.amount) }} {{ tokenSymbol(item.mark.token) }}</span>
            <span>{{ formatCurrency(item.mark.value) }}</span>
          </span>
          <span class="block text-xs text-muted">
            {{ networkName(item.mark.token.network) }}{{ lotCount(item.mark) }}
          </span>
        </TimelineMarkLink>
      </template>
    </UTimeline>

    <div v-else class="grid grid-cols-[9rem_1fr] text-sm">
      <div />
      <div ref="axisRow" class="relative h-10 text-xs text-muted" aria-hidden="true">
        <span
          v-for="tick in axis.ticks"
          :key="tick.label"
          class="absolute ps-1.5 whitespace-nowrap"
          :style="{ left: position(tick.at) }"
        >
          {{ tick.label }}
          <span v-if="tick.year" class="block text-muted">{{ tick.year }}</span>
        </span>
      </div>

      <template v-for="lane in lanes" :key="lane.key">
        <div class="border-t border-default py-3 min-w-0">
          <div class="font-medium text-highlighted truncate">{{ tokenSymbol(lane.token) }}</div>
          <div class="text-xs text-muted truncate">{{ networkName(lane.token.network) }}</div>
        </div>
        <div class="relative border-t border-default" :style="{ height: laneHeight(lane) }">
          <div
            v-for="tick in axis.ticks"
            :key="tick.label"
            class="absolute inset-y-0 border-s border-default/50"
            :style="{ left: position(tick.at) }"
          />
          <div
            v-for="{ mark, row, flipped } in lane.placed"
            :key="mark.key"
            class="absolute flex gap-2 whitespace-nowrap transition duration-300 ease-out starting:opacity-0 starting:scale-75 motion-reduce:transition-none"
            :class="flipped ? 'flex-row-reverse -translate-x-full origin-right' : 'origin-left'"
            :style="{
              left: position(mark.first.daysLeft),
              top: `${MARK_TOP_REM + row * ROW_REM}rem`,
              transitionDelay: `${Math.round(mark.first.daysLeft * 1.6)}ms`,
            }"
          >
            <span
              class="size-3.5 mt-0.5 shrink-0 rounded-full"
              :class="[
                mark.status === 'soon' ? 'bg-warning' : 'bg-inverted',
                flipped ? '-me-[7px]' : '-ms-[7px]',
              ]"
            />
            <TimelineMarkLink
              v-slot="{ linked }"
              :lots="mark.lots"
              class="-mx-1 px-1 -my-0.5 py-0.5"
              :class="flipped ? 'text-end' : 'text-start'"
            >
              <span class="block font-medium text-highlighted">
                {{ formatMarkDate(mark) }}
                <LotLinkIcon v-if="linked" />
              </span>
              <span class="block text-xs text-muted tabular-nums">
                {{ formatBalance(mark.amount)
                }}<span class="sr-only">{{ " " + tokenSymbol(mark.token) }}</span> ·
                {{ formatCurrency(mark.value) }}{{ lotCount(mark) }}
              </span>
            </TimelineMarkLink>
          </div>
        </div>
      </template>
    </div>
  </UCard>
</template>

<script setup lang="ts">
import type { TimelineItem } from "@nuxt/ui";
import { breakpointsTailwind, useBreakpoints, useElementSize } from "@vueuse/core";
import type { CalendarDate } from "#shared/utils/holdingPeriod";
import {
  STATUS,
  networkName,
  tokenSymbol,
  type UpcomingLot,
} from "~/components/holdingPeriod/holdingPeriodView";
import {
  formatMarkDate,
  formatMarkDaysLeft,
  placeMarks,
  timelineAxis,
  timelineLanes,
  timelineMarks,
  type TimelineAxis,
  type TimelineLane,
  type PlacedMark,
  type TimelineMark,
} from "~/components/holdingPeriod/timeline";
import LotLinkIcon from "~/components/holdingPeriod/LotLinkIcon.vue";
import TimelineMarkLink from "~/components/holdingPeriod/TimelineMarkLink.vue";
import { formatBalance, formatCurrency } from "~/utils/numberFormatters";

interface LotTimelineProps {
  /** Soonest first. */
  upcoming: UpcomingLot[];
  today: CalendarDate;
}

const props = defineProps<LotTimelineProps>();

const axisRow = useTemplateRef<HTMLElement>("axisRow");

const isDesktop = useBreakpoints(breakpointsTailwind).greaterOrEqual("lg");
const { width: axisWidth } = useElementSize(axisRow);

const marks = computed<TimelineMark[]>(() => timelineMarks(props.upcoming));
const axis = computed<TimelineAxis>(() => timelineAxis(props.today));
// Until the axis is measured, a share near what a 1024 px screen gives.
const labelShare = computed<number>(() =>
  axisWidth.value > 0 ? Math.min(1, LABEL_PX / axisWidth.value) : 0.33,
);
const lanes = computed<(TimelineLane & { placed: PlacedMark[] })[]>(() =>
  timelineLanes(marks.value).map(lane => ({
    ...lane,
    placed: placeMarks(lane.marks, axis.value.spanDays, labelShare.value),
  })),
);
const items = computed<(TimelineItem & { mark: TimelineMark })[]>(() =>
  marks.value.map(mark => ({
    mark,
    ui: { indicator: mark.status === "soon" ? "bg-warning" : "bg-inverted" },
  })),
);

function position(days: number): string {
  return `${(days / axis.value.spanDays) * 100}%`;
}

function laneHeight(lane: { placed: PlacedMark[] }): string {
  const rows = Math.max(1, ...lane.placed.map(p => p.row + 1));
  return `${LANE_REM + (rows - 1) * ROW_REM}rem`;
}

function lotCount(mark: TimelineMark): string {
  return mark.lots.length > 1 ? ` · ${mark.lots.length} lots` : "";
}

// A label as wide as "999.0000 · $99,999.99 · 12 lots", from the left edge of
// its dot, in pixels as measured in Chrome: a neighbour placed one width later
// in the same row keeps its dot clear of this label's text.
const LABEL_PX = 208;
// A lane of one row is 4 rem tall with its labels 0.75 rem from the top; each
// further row adds the height of a two-line label plus a gap.
const LANE_REM = 4;
const MARK_TOP_REM = 0.75;
const ROW_REM = 2.75;
</script>
