<template>
  <slot v-if="kind === 'loading'" name="loading" />
  <slot v-else-if="kind === 'ready'" />
  <UCard v-else-if="card" class="bg-default dark:bg-app-card border-muted">
    <UEmpty variant="naked" size="sm" v-bind="look" />
  </UCard>
  <UEmpty v-else variant="naked" size="sm" class="flex-1" v-bind="look" />
</template>

<script setup lang="ts">
import type { ButtonProps, EmptyProps } from "@nuxt/ui";
import { useNow } from "@vueuse/core";
import { lotsErrorStatus } from "~/composables/queries/useLots";
import { siweConfig } from "~/config/siwe";

interface LotsStateProps {
  data: LotsDto | undefined;
  error: unknown;
  /** A read is under way, the first or one after a failure. */
  fetching: boolean;
  /** When the last read failed, in epoch milliseconds. */
  failedAt: number;
  /** Frame a state in its own card, for a page without one around it. */
  card?: boolean;
}

type Kind =
  | "loading"
  | "ready"
  | "empty"
  | "failed"
  | "rateLimited"
  | "sessionExpired"
  | "otherWallet";

const props = defineProps<LotsStateProps>();
const emit = defineEmits<{ retry: [] }>();

const now = useNow({ interval: 1000 });

const kind = computed<Kind>(() => {
  if (props.data) return props.data.tokens.length ? "ready" : "empty";
  if (props.fetching || !props.error) return "loading";
  switch (lotsErrorStatus(props.error)) {
    case 429:
      return "rateLimited";
    case 401:
      return "sessionExpired";
    case 403:
      return "otherWallet";
    default:
      return "failed";
  }
});

const secondsToWait = computed<number>(() => {
  const deadline = props.failedAt + retryAfterSeconds(props.error) * 1000;
  return Math.max(0, Math.ceil((deadline - now.value.getTime()) / 1000));
});

const look = computed<EmptyProps>(() => {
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
    case "sessionExpired":
      return {
        icon: "i-lucide-wallet",
        title: "Your session has expired",
        description: "Sign in with your wallet again to see your lots.",
        actions: [connectWallet],
      };
    case "otherWallet":
      return {
        icon: "i-lucide-wallet",
        title: "Your session is for another wallet",
        description: "Sign in with the connected wallet to see its lots.",
        actions: [connectWallet],
      };
    default:
      return {
        icon: "i-lucide-triangle-alert",
        title: "Couldn’t load your lots",
        description: "Your transfer history couldn’t be read, so no dates are shown.",
        actions: [tryAgain],
      };
  }
});

/** Seconds the endpoint asked to wait; a missing or unreadable header means its full window. */
function retryAfterSeconds(error: unknown): number {
  const header = (error as { response?: Response } | null)?.response?.headers.get("retry-after");
  const seconds = Number(header);
  return header && Number.isFinite(seconds) && seconds >= 0 ? seconds : RATE_LIMIT_WINDOW_S;
}

// The endpoint's limit counts reads per minute (ADR-0007).
const RATE_LIMIT_WINDOW_S = 60;

const tryAgain: ButtonProps = {
  label: "Try again",
  icon: "i-lucide-refresh-cw",
  color: "neutral",
  variant: "subtle",
  onClick: () => emit("retry"),
};

// Asks the connected wallet to sign in again; once the server accepts the
// signature, the Session refreshes and the Lots query reads again. A refusal in
// the wallet leaves this state, and its button, as they were.
const connectWallet: ButtonProps = {
  label: "Connect wallet",
  icon: "i-lucide-wallet",
  color: "neutral",
  variant: "subtle",
  onClick: () => void siweConfig.signIn().catch(() => undefined),
};
</script>
