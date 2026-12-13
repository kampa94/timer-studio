<script setup lang="ts">
defineProps<{
  label: string
  time: string
  tone: 'study' | 'pause'
  active: boolean
  interactive: boolean
  disabled?: boolean
  cue: string | null
  ariaLabel: string
}>()

const emit = defineEmits<{ click: [] }>()
</script>

<template>
  <button
    type="button"
    class="counter counter-button"
    :class="[
      active ? (tone === 'study' ? 'counter-study' : 'counter-pause') : '',
      interactive ? 'counter-ready' : '',
    ]"
    :disabled="disabled"
    :aria-pressed="active"
    :aria-label="ariaLabel"
    @click="emit('click')"
  >
    <span class="kicker">{{ label }}</span>
    <span class="counter-time">{{ time }}</span>
    <span class="counter-state">
      <span v-if="active" class="live-dot" aria-hidden="true" />
      {{ active ? 'In corso' : (cue ?? 'In attesa') }}
    </span>
  </button>
</template>
