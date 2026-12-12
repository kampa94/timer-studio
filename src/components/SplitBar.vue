<script setup lang="ts">
import { computed } from 'vue'
import { formatClock } from '../domain/format'

const props = defineProps<{ studyMs: number; pauseMs: number }>()
const total = computed(() => Math.max(0, props.studyMs) + Math.max(0, props.pauseMs))
const studyPct = computed(() => (total.value === 0 ? 0 : (props.studyMs / total.value) * 100))
const pausePct = computed(() => (total.value === 0 ? 0 : (props.pauseMs / total.value) * 100))
const label = computed(() => `Ripartizione: studio ${formatClock(props.studyMs)}, pause ${formatClock(props.pauseMs)}`)
</script>

<template>
  <div class="flex h-2 overflow-hidden rounded-full bg-line" role="img" :aria-label="label">
    <div class="h-full bg-study" :style="{ width: `${studyPct}%` }" />
    <div class="h-full bg-pause" :style="{ width: `${pausePct}%` }" />
  </div>
</template>
