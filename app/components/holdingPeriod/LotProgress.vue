<template>
  <UProgress
    :model-value="filled ? percent : 0"
    :max="100"
    size="sm"
    :color="color"
    :aria-label="`${percent}% of the holding period served`"
    :ui="{ indicator: 'duration-500' }"
  />
</template>

<script setup lang="ts">
interface LotProgressProps {
  /** Share of the Holding period served, 0 to 100. */
  percent: number;
  /** A Nuxt UI color, or a CSS color. */
  color: string;
}

defineProps<LotProgressProps>();

// Starts empty and fills to `percent` on the next frame, so the bar grows in,
// then follows `percent` when the Lots change; the theme drops the transition
// under reduced motion.
const filled = ref<boolean>(false);

onMounted(() => {
  requestAnimationFrame(() => (filled.value = true));
});
</script>
