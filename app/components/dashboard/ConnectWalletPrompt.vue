<template>
  <div class="text-center py-12">
    <UEmpty icon="i-lucide-wallet" :description="description" class="text-muted">
      <template #actions>
        <UButton to="/" color="primary"> Go to Home </UButton>
      </template>
    </UEmpty>
  </div>
</template>

<script setup lang="ts">
interface ConnectWalletPromptProps {
  description: string;
}

defineProps<ConnectWalletPromptProps>();
</script>
