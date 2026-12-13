<script setup lang="ts">
import { ref } from 'vue'

defineProps<{ disabled?: boolean }>()
const emit = defineEmits<{ click: [] }>()
const button = ref<HTMLButtonElement | null>(null)

function focus(): void {
  button.value?.focus()
}

defineExpose({ focus })
</script>

<template>
  <button ref="button" type="button" class="fab" :disabled="disabled" @click="emit('click')">
    <svg viewBox="0 0 24 24" aria-hidden="true" class="h-5 w-5" fill="currentColor">
      <rect x="6" y="6" width="12" height="12" rx="2" />
    </svg>
    Chiudi
    <span class="sr-only"> e salva la sessione</span>
  </button>
</template>
