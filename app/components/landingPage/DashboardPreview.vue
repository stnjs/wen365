<template>
  <div
    class="mt-24 relative max-w-6xl mx-auto animate-fade-up group cursor-default"
    :style="{ animationDelay: '400ms' }"
    role="img"
    aria-label="The Wen365 dashboard with demo data"
  >
    <div
      class="absolute top-10 left-1/2 -translate-x-1/2 w-3/4 h-32 bg-emerald-500/10 blur-[80px] rounded-full"
    />

    <!-- Browser frame -->
    <div
      inert
      class="border border-accented bg-[#0c0c0e] rounded-xl overflow-hidden shadow-2xl shadow-black relative ring-1 ring-white/5 transition-transform duration-700 ease-out group-hover:scale-[1.02]"
    >
      <div class="h-11 bg-zinc-900/80 border-b border-muted flex items-center px-4 justify-between">
        <div class="flex items-center gap-2">
          <div class="w-3 h-3 rounded-full bg-[#FF5F57]" />
          <div class="w-3 h-3 rounded-full bg-[#FEBC2E]" />
          <div class="w-3 h-3 rounded-full bg-[#28C840]" />
        </div>
        <div
          class="hidden sm:flex items-center justify-center gap-2 bg-app-overlay-light border border-muted rounded px-4 md:px-32 py-1"
        >
          <UIcon name="i-lucide-lock" class="w-3 h-3 text-dimmed" />
          <span class="text-xs text-dimmed font-medium">wen365.xyz/dashboard</span>
        </div>
        <div class="w-14" />
      </div>

      <div class="h-224 mask-b-from-90%">
        <DashboardPreviewScreen />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// Loaded on its own so the charts and the table do not hold up the page's first paint.
// `suspensible: false` because the page's own Suspense would otherwise wait for it.
const DashboardPreviewScreen = defineAsyncComponent({
  loader: () => import("~/components/landingPage/DashboardPreviewScreen.vue"),
  suspensible: false,
});
</script>
