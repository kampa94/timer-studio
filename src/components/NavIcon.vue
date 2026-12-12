<script setup lang="ts">
defineProps<{ name: 'timer' | 'history' | 'dashboard' | 'settings' }>()
</script>

<template>
  <svg viewBox="0 0 24 24" aria-hidden="true" class="h-5 w-5 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <template v-if="name === 'timer'">
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8.5V12l2.4 1.6" />
    </template>
    <template v-else-if="name === 'history'">
      <path d="M8 7h11M8 12h11M8 17h7" />
      <circle cx="4.8" cy="7" r="1" fill="currentColor" stroke="none" />
      <circle cx="4.8" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="4.8" cy="17" r="1" fill="currentColor" stroke="none" />
    </template>
    <template v-else-if="name === 'dashboard'">
      <path d="M5 19V10M12 19V5M19 19v-7" />
    </template>
    <template v-else>
      <path d="M4 8h9M17 8h3M4 16h3M11 16h9" />
      <circle cx="15.5" cy="8" r="2" />
      <circle cx="8.5" cy="16" r="2" />
    </template>
  </svg>
</template>
