<template>
  <!-- The dashboard's own components, laid out as in `pages/dashboard.vue` and shrunk,
       since the preview is narrower than the window their breakpoints read. -->
  <div class="flex h-280 w-[125%] origin-top-left scale-80">
    <div class="hidden lg:flex flex-col w-54 shrink-0 border-e border-default">
      <div class="h-(--ui-header-height) flex items-center px-4">
        <Logo />
      </div>
      <div class="flex-1 flex flex-col gap-4 px-4 py-2">
        <UDashboardSearchButton class="bg-transparent ring-default" />
        <UNavigationMenu :items="pages" orientation="vertical" />
        <UNavigationMenu :items="SIDEBAR_LINKS" orientation="vertical" class="mt-auto" />
      </div>
    </div>

    <div class="flex-1 min-w-0 flex flex-col">
      <UDashboardNavbar title="Dashboard" class="shrink-0">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
        <template #right>
          <UButton label="Connect Wallet" color="neutral" class="rounded-full" />
        </template>
      </UDashboardNavbar>
      <UDashboardToolbar>
        <template #left>
          <DemoNotice />
        </template>
      </UDashboardToolbar>

      <div class="p-4 sm:p-6 space-y-6">
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <NetWorthCard
            :total-value="DEMO_PORTFOLIO.totalValue"
            :value-change-24h="DEMO_PORTFOLIO.totalValueChange24h"
            :value-change-percent-24h="DEMO_PORTFOLIO.totalValueChangePercent24h"
          />
          <UCard class="bg-app-card border-muted lg:col-span-2">
            <PortfolioChart :current-value="DEMO_PORTFOLIO.totalValue" demo />
          </UCard>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <HoldingPeriodCard class="lg:col-span-2" demo />
          <UCard class="bg-app-card border-muted">
            <template #header>
              <div class="flex items-center gap-2">
                <UIcon name="i-lucide-chart-pie" class="size-3.5 text-emerald-400" />
                <span class="font-medium">Asset Allocation</span>
              </div>
            </template>
            <AssetAllocationChart
              :data="DEMO_PORTFOLIO.tokens"
              :total-value="DEMO_PORTFOLIO.totalValue"
            />
          </UCard>
        </div>

        <AssetsTable :tokens="DEMO_PORTFOLIO.tokens" :is-loading="false" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { NavigationMenuItem } from "@nuxt/ui";
import AssetAllocationChart from "~/components/AssetAllocationChart.vue";
import DemoNotice from "~/components/dashboard/DemoNotice.vue";
import { SIDEBAR_LINKS, SIDEBAR_PAGES } from "~/components/dashboard/sidebarItems";
import HoldingPeriodCard from "~/components/holdingPeriod/HoldingPeriodCard.vue";
import AssetsTable from "~/components/portfolio/AssetsTable/AssetsTable.vue";
import NetWorthCard from "~/components/portfolio/NetWorthCard.vue";
import PortfolioChart from "~/components/portfolio/PortfolioChart.vue";
import { DEMO_PORTFOLIO } from "~/utils/demoData";

// The menu marks the page it is on, which here is the landing page.
const pages: NavigationMenuItem[] = SIDEBAR_PAGES.map(page => ({
  ...page,
  active: page.to === "/dashboard",
}));
</script>
