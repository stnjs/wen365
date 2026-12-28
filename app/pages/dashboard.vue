<template>
  <NuxtLayout name="dashboard">
    <UDashboardPanel id="dashboard">
      <template #header>
        <UDashboardNavbar title="Dashboard">
          <template #leading>
            <UDashboardSidebarCollapse />
          </template>

          <template #right>
            <ConnectWalletButton />
          </template>
        </UDashboardNavbar>
        <UDashboardToolbar>
          <template #left>
            <div
              v-if="isDemoMode && !address"
              class="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20"
            >
              <UIcon name="i-lucide-flask-conical" class="size-3.5 text-amber-400" />
              <span class="text-xs text-amber-400 font-medium">
                Viewing demo data.
                <span class="hidden sm:inline text-amber-400/70"
                  >Connect your wallet to see your real portfolio.</span
                >
              </span>
            </div>
          </template>
          <template #right>
            <div class="flex items-center gap-2">
              <span v-if="lastUpdated" class="text-xs text-dimmed">
                Last updated: {{ lastUpdated }}
              </span>
              <UTooltip text="Refresh Portfolio">
                <UButton
                  icon="i-lucide-refresh-cw"
                  color="neutral"
                  variant="ghost"
                  :disabled="isLoading"
                  @click="refetchPortfolio()"
                />
              </UTooltip>
            </div>
          </template>
        </UDashboardToolbar>
      </template>
      <template #body>
        <div>
          <!-- Empty State - No Wallet Connected and not in demo mode -->
          <ConnectWalletPrompt v-if="!address && !isDemoMode" />
          <!-- Refused read: the way back is Connect wallet at the top right -->
          <UCard v-else-if="signInMessage" class="bg-app-card border-muted">
            <UEmpty variant="naked" size="sm" v-bind="signInMessage" />
          </UCard>
          <!-- Portfolio Content -->
          <div v-else class="space-y-6">
            <!-- Top Section: Net Worth & Graph -->
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <UCard v-if="failure" class="bg-app-card border-muted" :ui="{ body: 'h-full flex' }">
                <UEmpty variant="naked" size="sm" class="flex-1" v-bind="failure" />
              </UCard>
              <NetWorthCard
                v-else
                :total-value="portfolio?.totalValue"
                :value-change-24h="portfolio?.totalValueChange24h"
                :value-change-percent-24h="portfolio?.totalValueChangePercent24h"
              />

              <!-- Portfolio Graph Card -->
              <UCard class="bg-app-card border-muted lg:col-span-2">
                <PortfolioChart
                  :address="address"
                  :current-value="portfolio?.totalValue"
                  :demo="showDemo"
                />
              </UCard>
            </div>

            <!-- Middle Section: Holding-period tracker & Allocation -->
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <HoldingPeriodCard class="lg:col-span-2" :address="address" :demo="showDemo" />

              <!-- Asset Allocation Card -->
              <UCard class="bg-app-card border-muted">
                <template #header>
                  <div class="flex items-center gap-2">
                    <UIcon name="i-lucide-chart-pie" class="size-3.5 text-emerald-400" />
                    <span class="font-medium">Asset Allocation</span>
                  </div>
                </template>
                <AssetAllocationChart
                  :data="tokens"
                  :total-value="portfolio?.totalValue"
                  :is-loading="isLoading"
                />
              </UCard>
            </div>

            <!-- Assets Table -->
            <AssetsTable v-if="!failure" :tokens="tokens" :is-loading="isLoading" />
          </div>
        </div>
      </template>
    </UDashboardPanel>
  </NuxtLayout>
</template>

<script setup lang="ts">
import { computed, onMounted, shallowRef, watch } from "vue";
import type { ButtonProps, EmptyProps } from "@nuxt/ui";
import { usePortfolio } from "~/composables/queries/usePortfolio";
import { useAppKitAccount } from "@reown/appkit/vue";
import AssetsTable from "~/components/portfolio/AssetsTable/AssetsTable.vue";
import AssetAllocationChart from "~/components/AssetAllocationChart.vue";
import PortfolioChart from "~/components/portfolio/PortfolioChart.vue";
import NetWorthCard from "~/components/portfolio/NetWorthCard.vue";
import HoldingPeriodCard from "~/components/holdingPeriod/HoldingPeriodCard.vue";
import ConnectWalletPrompt from "~/components/dashboard/ConnectWalletPrompt.vue";
import { isRefused } from "~/composables/queries/refusedReads";
import { signInPrompt } from "~/utils/signInPrompt";

const accountData = useAppKitAccount();
const address = computed<string | undefined>(() => accountData.value?.address);

const signedIn = useSignedIn(address);

const { isDemoMode } = useDemoMode();
const showDemo = computed<boolean>(() => isDemoMode.value && !address.value);

const {
  data: portfolio,
  error,
  isLoading,
  isFetching,
  refetch: refetchPortfolio,
  dataUpdatedAt,
} = usePortfolio(address, { demo: showDemo });

// A new read clears the query's error, so the last one is kept for the message.
const lastError = shallowRef<Error | null>(null);
watch(error, latest => {
  if (latest) lastError.value = latest;
});
watch(address, () => {
  lastError.value = null;
});

const lastUpdated = computed<string>(() => {
  if (!dataUpdatedAt.value) return "";
  return new Date(dataUpdatedAt.value).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
});

const tokens = computed<TokenDto[]>(() => portfolio.value?.tokens || []);

const tryAgain = computed<ButtonProps>(() => ({
  label: "Try again",
  icon: "i-lucide-refresh-cw",
  color: "neutral",
  variant: "subtle",
  loading: isFetching.value,
  onClick: () => void refetchPortfolio(),
}));

// The read after a sign-in shows the placeholders. Any other read, such as the one
// on a return to the tab, is refused again, so the message stays up meanwhile.
const signInMessage = computed<EmptyProps | null>(() => {
  if (portfolio.value || (signedIn.value && isFetching.value)) return null;
  return signInPrompt(lastError.value, "portfolio");
});

// Try again keeps its message up while it reads.
const failure = computed<EmptyProps | null>(() => {
  if (portfolio.value || !lastError.value || isRefused(lastError.value)) return null;
  return {
    icon: "i-lucide-triangle-alert",
    title: "Couldn’t load your portfolio",
    description: "Your balances couldn’t be read, so no values are shown.",
    actions: [tryAgain.value],
  };
});

onMounted(async () => {
  if (address.value) {
    await refetchPortfolio();
  }
});
</script>
