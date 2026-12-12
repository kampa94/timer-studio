<script setup lang="ts">
import { computed } from 'vue'
import { ringSliceStrokes, type RingSlice } from '../domain/ring'

const RADIUS = 52
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

const props = defineProps<{
  time: string
  target: string
  caption: string
  slices: RingSlice[]
}>()

const strokes = computed(() => ringSliceStrokes(props.slices, CIRCUMFERENCE))
</script>

<template>
  <div>
    <div class="total-clock">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle class="clock-track" cx="60" cy="60" :r="RADIUS" />
        <circle
          v-for="(stroke, index) in strokes"
          :key="`${stroke.kind}-${index}`"
          class="clock-slice"
          :class="stroke.kind === 'study' ? 'clock-slice-study' : 'clock-slice-pause'"
          cx="60"
          cy="60"
          :r="RADIUS"
          :pathLength="CIRCUMFERENCE"
          :stroke-dasharray="`${stroke.length} ${stroke.gap}`"
          :stroke-dashoffset="stroke.dashoffset"
          transform="rotate(-90 60 60)"
        />
      </svg>
      <div class="total-clock-copy">
        <p class="kicker">Tempo totale</p>
        <p class="clock-time">{{ time }}</p>
        <p class="clock-target">Obiettivo {{ target }}</p>
        <p class="clock-caption">{{ caption }}</p>
      </div>
    </div>
    <p class="clock-legend">
      <span><span class="clock-swatch" aria-hidden="true" /> Studio</span>
      <span><span class="clock-swatch clock-swatch-pause" aria-hidden="true" /> Pausa</span>
    </p>
  </div>
</template>
