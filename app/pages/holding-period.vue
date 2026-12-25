<template>
  <NuxtLayout name="dashboard">
    <UDashboardPanel id="holding-period">
      <template #header>
        <UDashboardNavbar title="Holding period">
          <template #leading>
            <UDashboardSidebarCollapse />
          </template>

          <template #right>
            <ConnectWalletButton />
          </template>
        </UDashboardNavbar>
      </template>

      <template #body>
        <ConnectWalletPrompt
          v-if="!address && !isDemoMode"
          description="Connect your wallet to see your lots"
        />
        <HoldingPeriodPanel v-else :address="address" :demo="showDemo" />
      </template>
    </UDashboardPanel>
  </NuxtLayout>
</template>

<script setup lang="ts">
import { useAppKitAccount } from "@reown/appkit/vue";
import ConnectWalletPrompt from "~/components/dashboard/ConnectWalletPrompt.vue";
import HoldingPeriodPanel from "~/components/holdingPeriod/HoldingPeriodPanel.vue";

const accountData = useAppKitAccount();
const address = computed<string | undefined>(() => accountData.value?.address);

const { isDemoMode } = useDemoMode();
const showDemo = computed<boolean>(() => isDemoMode.value && !address.value);
</script>
