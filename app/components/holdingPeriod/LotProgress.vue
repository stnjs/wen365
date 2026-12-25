<template>
  <UProgress
    :model-value="shown"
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

const props = defineProps<LotProgressProps>();

// Starts empty and fills to `percent` on the next frame, so the bar grows in;
// the theme drops the transition under reduced motion.
const shown = ref<number>(0);

onMounted(() => {
  requestAnimationFrame(() => (shown.value = props.percent));
});
</script>
