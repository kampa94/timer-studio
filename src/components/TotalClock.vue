<script setup lang="ts">
import type { RingArc } from '../domain/ring'

const RADIUS = 52
const CENTER = 60

defineProps<{
  time: string
  target: string
  caption: string
  arcs: readonly RingArc[]
}>()

function round(value: number): number {
  return Math.round(value * 1000) / 1000
}

/** Arc from 12 o'clock, clockwise. A full lap is two semicircles because one SVG arc cannot close. */
function arcPath(arc: RingArc): string {
  const start = Math.min(1, Math.max(0, arc.start))
  const length = Math.min(1 - start, Math.max(0, arc.length))
  if (length <= 0) return ''
  if (start <= 0.0001 && length >= 0.9999) {
    const top = CENTER - RADIUS
    const bottom = CENTER + RADIUS
    return `M ${CENTER} ${top} A ${RADIUS} ${RADIUS} 0 1 1 ${CENTER} ${bottom} A ${RADIUS} ${RADIUS} 0 1 1 ${CENTER} ${top}`
  }
  const startAngle = -Math.PI / 2 + start * Math.PI * 2
  const endAngle = startAngle + length * Math.PI * 2
  const x1 = round(CENTER + RADIUS * Math.cos(startAngle))
  const y1 = round(CENTER + RADIUS * Math.sin(startAngle))
  const x2 = round(CENTER + RADIUS * Math.cos(endAngle))
  const y2 = round(CENTER + RADIUS * Math.sin(endAngle))
  const large = length > 0.5 ? 1 : 0
  return `M ${x1} ${y1} A ${RADIUS} ${RADIUS} 0 ${large} 1 ${x2} ${y2}`
}
</script>

<template>
  <div class="total-clock">
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <circle class="clock-track" cx="60" cy="60" :r="RADIUS" />
      <path
        v-for="(arc, index) in arcs"
        :key="`${arc.kind}-${index}`"
        class="clock-arc"
        :class="arc.kind === 'study' ? 'clock-arc-study' : 'clock-arc-pause'"
        :d="arcPath(arc)"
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
