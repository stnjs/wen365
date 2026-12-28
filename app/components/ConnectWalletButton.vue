<template>
  <UButton
    v-if="!signedIn"
    v-bind="$attrs"
    :disabled="isConnecting"
    :loading="isConnecting"
    loading-auto
    :size="size"
    class="rounded-full cursor-pointer"
    :color="color"
    @click="isConnected ? signIn() : handleConnect()"
  >
    <slot>
      {{ isConnecting ? "Connecting..." : label }}
    </slot>
  </UButton>
  <appkit-account-button v-else-if="showConnected" />
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useAppKit, useAppKitAccount } from "@reown/appkit/vue";
import { siweConfig } from "~/config/siwe";

interface ConnectWalletButtonProps {
  label?: string;
  showConnected?: boolean;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  variant?: "solid" | "outline" | "soft" | "subtle" | "ghost" | "link";
  color?: "primary" | "secondary" | "neutral" | "success" | "warning" | "error";
}

withDefaults(defineProps<ConnectWalletButtonProps>(), {
  label: "Connect wallet",
  showConnected: true,
  size: "md",
  variant: "soft",
  color: "neutral",
});

const accountData = useAppKitAccount();
const { open } = useAppKit();
const toast = useToast();

const isConnected = computed<boolean>(() => accountData.value?.isConnected ?? false);
const isConnecting = computed<boolean>(() => accountData.value?.status === "connecting");
// A connected wallet without a Session of its own can read nothing until it signs in.
const signedIn = useSignedIn(() => accountData.value?.address);

const handleConnect = async () => {
  try {
    await open({ view: "Connect", namespace: "eip155" });
  } catch {
    toast.add({
      title: "Couldn't open the wallet picker",
      description: "Please try again.",
      color: "error",
      icon: "i-lucide-triangle-alert",
    });
  }
};

// The promise keeps the button loading until the wallet answers: a second sign-in
// meanwhile would replace the first one's nonce, and both would fail. AppKit itself
// shows a failed or refused signature, in its own Sign In window.
const signIn = () => siweConfig.signIn().catch(() => undefined);
</script>
