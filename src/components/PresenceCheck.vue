<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import { useCheckIn } from '../composables/useCheckIn'
import { CHECK_IN_RESPONSE_MS } from '../domain/checkIn'

const { open, notice, secondsLeft, confirmStudying, choosePause, dismissNotice } = useCheckIn()
const titleId = useId()
const descriptionId = useId()
const confirmButton = ref<HTMLButtonElement | null>(null)
const pauseButton = ref<HTMLButtonElement | null>(null)
const windowSeconds = CHECK_IN_RESPONSE_MS / 1000
const fraction = computed(() => Math.min(1, Math.max(0, secondsLeft.value / windowSeconds)))
let previouslyFocused: HTMLElement | null = null

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopImmediatePropagation()
    confirmStudying()
    return
  }
  if (event.key !== 'Tab') return
  const first = confirmButton.value
  const last = pauseButton.value
  if (!first || !last) return
  const active = document.activeElement
  const backwards = event.shiftKey
  if (backwards && active === first) {
    event.preventDefault()
    last.focus()
    return
  }
  if (!backwards && active === last) {
    event.preventDefault()
    first.focus()
    return
  }
  if (active !== first && active !== last) {
    event.preventDefault()
    ;(backwards ? last : first).focus()
  }
}

watch(open, async (isOpen) => {
  if (!isOpen) {
    window.removeEventListener('keydown', onKeydown, true)
    previouslyFocused?.focus()
    previouslyFocused = null
    return
  }
  previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null
  window.addEventListener('keydown', onKeydown, true)
  await nextTick()
  confirmButton.value?.focus()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown, true)
})
</script>

<template>
  <div v-if="notice" class="presence-notice" role="status">
    <p class="m-0">{{ notice }}</p>
    <button type="button" class="icon-button shrink-0" aria-label="Chiudi l'avviso" @click="dismissNotice">
      <svg viewBox="0 0 24 24" aria-hidden="true" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
  </div>

  <Teleport v-if="open" to="body">
    <div class="confirm-root">
      <div class="confirm-backdrop" />
      <div
        role="alertdialog"
        aria-modal="true"
        :aria-labelledby="titleId"
        :aria-describedby="descriptionId"
        class="confirm-dialog panel"
      >
        <h2 :id="titleId" class="confirm-title">Stai ancora studiando?</h2>
        <p :id="descriptionId" class="mt-3 mb-0 text-muted">Se non rispondi entro il tempo indicato, il timer passa in pausa.</p>
        <div
          class="checkin-meter"
          role="progressbar"
          aria-valuemin="0"
          :aria-valuemax="windowSeconds"
          :aria-valuenow="secondsLeft"
          :aria-label="`Secondi rimasti: ${secondsLeft}`"
        >
          <span class="checkin-meter-bar" :style="{ transform: `scaleX(${fraction})` }" />
        </div>
        <p class="checkin-seconds">{{ secondsLeft }}s</p>
        <div class="confirm-actions">
          <button
            ref="confirmButton"
            type="button"
            class="btn btn-primary"
            @click="confirmStudying"
          >
            Sì, sto studiando
          </button>
          <button
            ref="pauseButton"
            type="button"
            class="btn btn-secondary"
            @click="choosePause"
          >
            Vai in pausa
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
