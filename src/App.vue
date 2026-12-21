<script setup lang="ts">
import { onMounted } from 'vue'
import { Analytics } from '@vercel/analytics/vue'
import { installAudioUnlock } from './audio/bell'
import AppShell from './components/AppShell.vue'
import { installCheckIn } from './composables/useCheckIn'
import { installSurface } from './composables/installSurface'
import { installWakeLock } from './composables/installWakeLock'

installWakeLock()
installSurface()
installCheckIn()

onMounted(() => {
  installAudioUnlock()
})
</script>

<template>
  <Analytics />
  <AppShell />
  <Analytics />
</template>
