<template>
  <UDashboardSidebar id="default" collapsible resizeable>
    <template #header="{ collapsed }">
      <NuxtLink to="/">
        <img
          v-if="collapsed"
          src="~/assets/images/wen365-icon.svg"
          alt="Wen365 Logo"
          class="w-10 h-10"
        />
        <Logo v-else size="md" />
      </NuxtLink>
    </template>
    <template #default="{ collapsed }">
      <UDashboardSearchButton :collapsed="collapsed" class="bg-transparent ring-default" />
      <UNavigationMenu :collapsed="collapsed" :items="SIDEBAR_PAGES" orientation="vertical" />

      <UNavigationMenu
        :collapsed="collapsed"
        :items="SIDEBAR_LINKS"
        orientation="vertical"
        class="mt-auto"
      />
    </template>
  </UDashboardSidebar>
</template>
<script setup lang="ts">
import { SIDEBAR_LINKS, SIDEBAR_PAGES } from "~/components/dashboard/sidebarItems";
</script>
