<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, useId } from 'vue'
import {
  CLOSE_CONFIRM_ACCEPT,
  CLOSE_CONFIRM_CANCEL,
  CLOSE_CONFIRM_QUESTION,
} from '../domain/closeConfirm'

defineProps<{ busy?: boolean }>()
const emit = defineEmits<{
  cancel: []
  confirm: []
  escape: []
  backdrop: []
}>()

const titleId = useId()
const cancelButton = ref<HTMLButtonElement | null>(null)
const confirmButton = ref<HTMLButtonElement | null>(null)

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopImmediatePropagation()
    emit('escape')
    return
  }
  if (event.key !== 'Tab') return
  const first = cancelButton.value
  const last = confirmButton.value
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
        <div class="confirm-actions">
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
        </div>
      </div>
    </div>
  </Teleport>
</template>
