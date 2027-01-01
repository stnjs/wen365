<template>
  <slot v-if="kind === 'loading'" name="loading" />
  <slot v-else-if="kind === 'ready'" />
  <UCard v-else-if="card" class="bg-default dark:bg-app-card border-muted">
    <UEmpty variant="naked" size="sm" v-bind="emptyState" />
  </UCard>
  <UEmpty v-else variant="naked" size="sm" class="flex-1" v-bind="emptyState" />
</template>

<script setup lang="ts">
import type { ButtonProps, EmptyProps } from "@nuxt/ui";
import { useNow } from "@vueuse/core";
import { errorStatus, isRefused } from "~/composables/queries/refusedReads";
import { lotsRetryAfterSeconds } from "~/composables/queries/useLots";
import { signInPrompt } from "~/utils/signInPrompt";

interface LotsStateProps {
  data: LotsDto | undefined;
  /** From useLastFailure, so a refusal stays while a new read is refused again. */
  lastFailure: unknown;
  /** A read is under way, the first or one after a failure. */
  fetching: boolean;
  /** When the last read failed, in epoch milliseconds. */
  failedAt: number;
  /** Frame a state in its own card, for a page without one around it. */
  card?: boolean;
}

type LotsStateKind = "loading" | "ready" | "empty" | "failed" | "rateLimited" | "refused";

const props = defineProps<LotsStateProps>();
const emit = defineEmits<{ retry: [] }>();

const now = useNow({ interval: 1000 });

const kind = computed<LotsStateKind>(() => {
  if (isRefused(props.lastFailure)) return "refused";
  if (props.data) return props.data.tokens.length ? "ready" : "empty";
  if (props.fetching || !props.lastFailure) return "loading";
  return errorStatus(props.lastFailure) === 429 ? "rateLimited" : "failed";
});

const secondsToWait = computed<number>(() => {
  const deadline = props.failedAt + lotsRetryAfterSeconds(props.lastFailure) * 1000;
  return Math.max(0, Math.ceil((deadline - now.value.getTime()) / 1000));
});

const emptyState = computed<EmptyProps>(() => {
  switch (kind.value) {
    case "empty":
      return {
        icon: "i-lucide-coins",
        title: "No tokens yet",
        description: "Tokens in your wallet show up here with the date each lot turns long-term.",
      };
    case "rateLimited": {
      const seconds = secondsToWait.value;
      return {
        icon: "i-lucide-timer",
        title: "Too many requests",
        description: seconds
          ? `You can load your lots again in ${seconds === 1 ? "1 second" : `${seconds} seconds`}.`
          : "You can load your lots again now.",
        actions: seconds ? [] : [tryAgain],
      };
    }
    default:
      return (
        signInPrompt(props.lastFailure, "lots") ?? {
          icon: "i-lucide-triangle-alert",
          title: "Couldn’t load your lots",
          description: "Your transfer history couldn’t be read, so no dates are shown.",
          actions: [tryAgain],
        }
      );
  }
});

const tryAgain: ButtonProps = {
  label: "Try again",
  icon: "i-lucide-refresh-cw",
  color: "neutral",
  variant: "subtle",
  onClick: () => emit("retry"),
};
</script>
