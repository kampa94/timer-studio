<script setup lang="ts">
import { onMounted } from 'vue'
import { installAudioUnlock } from './audio/bell'
import AppShell from './components/AppShell.vue'

onMounted(() => {
  installAudioUnlock()
})
</script>

<template>
  <AppShell />
</template>
