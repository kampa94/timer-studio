<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, useId } from 'vue'
import {
  CLOSE_CONFIRM_ACCEPT,
  CLOSE_CONFIRM_CANCEL,
  CLOSE_CONFIRM_DISCARD,
  CLOSE_CONFIRM_QUESTION,
} from '../domain/closeConfirm'

defineProps<{ busy?: boolean }>()
const emit = defineEmits<{
  cancel: []
  confirm: []
  discard: []
  escape: []
  backdrop: []
}>()

const titleId = useId()
const cancelButton = ref<HTMLButtonElement | null>(null)
const confirmButton = ref<HTMLButtonElement | null>(null)
const discardButton = ref<HTMLButtonElement | null>(null)

function focusableButtons(): HTMLButtonElement[] {
  return [cancelButton.value, confirmButton.value, discardButton.value].filter(
    (button): button is HTMLButtonElement => button instanceof HTMLButtonElement && !button.disabled,
  )
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopImmediatePropagation()
    emit('escape')
    return
  }
  if (event.key !== 'Tab') return
  const buttons = focusableButtons()
  const first = buttons[0]
  if (!first) return
  event.preventDefault()
  const active = document.activeElement
  const index = buttons.indexOf(active as HTMLButtonElement)
  const direction = event.shiftKey ? -1 : 1
  const next = index === -1
    ? (event.shiftKey ? buttons[buttons.length - 1] : first)
    : buttons[(index + direction + buttons.length) % buttons.length]
  next?.focus()
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown, true)
  void nextTick(() => cancelButton.value?.focus())
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown, true)
})
</script>

<template>
  <Teleport to="body">
    <div class="confirm-root">
      <div class="confirm-backdrop" @click="emit('backdrop')" />
      <div
        role="alertdialog"
        aria-modal="true"
        :aria-labelledby="titleId"
        class="confirm-dialog panel"
      >
        <h2 :id="titleId" class="confirm-title">{{ CLOSE_CONFIRM_QUESTION }}</h2>
        <div class="confirm-actions confirm-actions-close">
          <button
            ref="cancelButton"
            type="button"
            class="btn btn-secondary"
            @click="emit('cancel')"
          >
            {{ CLOSE_CONFIRM_CANCEL }}
          </button>
          <button
            ref="confirmButton"
            type="button"
            class="btn btn-primary"
            :disabled="busy"
            @click="emit('confirm')"
          >
            {{ CLOSE_CONFIRM_ACCEPT }}
          </button>
          <button
            ref="discardButton"
            type="button"
            class="btn btn-discard"
            :disabled="busy"
            @click="emit('discard')"
          >
            {{ CLOSE_CONFIRM_DISCARD }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
