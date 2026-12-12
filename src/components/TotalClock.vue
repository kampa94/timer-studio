<script setup lang="ts">
const RADIUS = 52
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

defineProps<{
  time: string
  target: string
  caption: string
  progress: number
  reached: boolean
}>()
</script>

<template>
  <div class="total-clock">
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <circle class="clock-track" cx="60" cy="60" :r="RADIUS" />
      <circle
        class="clock-progress"
        :class="{ 'clock-progress-done': reached }"
        cx="60"
        cy="60"
        :r="RADIUS"
        :stroke-dasharray="CIRCUMFERENCE"
        :stroke-dashoffset="CIRCUMFERENCE * (1 - progress)"
      />
    </svg>
    <div class="total-clock-copy">
      <p class="kicker">Tempo totale</p>
      <p class="clock-time">{{ time }}</p>
      <p class="clock-target">Obiettivo {{ target }}</p>
      <p class="clock-caption">{{ caption }}</p>
    </div>
  </div>
</template>
