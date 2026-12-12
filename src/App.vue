<script setup lang="ts">
import { onMounted } from 'vue'
import { installAudioUnlock } from './audio/bell'
import AppShell from './components/AppShell.vue'
import { installWakeLock } from './composables/installWakeLock'

installWakeLock()

onMounted(() => {
  installAudioUnlock()
})
</script>

<template>
  <AppShell />
</template>
