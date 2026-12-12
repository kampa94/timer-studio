<script setup lang="ts">
defineProps<{
  label: string
  time: string
  tone: 'study' | 'pause'
  active: boolean
}>()
</script>

<template>
  <article class="counter" :class="active ? (tone === 'study' ? 'counter-study' : 'counter-pause') : ''">
    <p class="kicker">{{ label }}</p>
    <p class="counter-time">{{ time }}</p>
    <p class="counter-state">
      <span v-if="active" class="live-dot" aria-hidden="true" />
      {{ active ? 'In corso' : 'In attesa' }}
    </p>
  </article>
</template>
