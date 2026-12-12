<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { reportError } from '../composables/appError'
import { STORAGE_ERROR } from '../composables/messages'
import { notifySessionDeleted, useSessionToast } from '../composables/sessionToast'
import { useSessions } from '../composables/useSessions'
import { useTimer } from '../composables/useTimer'
import { applySessionDeletion } from '../domain/sessionUndo'

const route = useRoute()
const router = useRouter()
const { toast, dismiss } = useSessionToast()
const { remove } = useSessions()
const { summary } = useTimer()
const deleting = ref(false)

async function onDelete(): Promise<void> {
  const current = toast.value
  if (!current || current.kind !== 'saved' || deleting.value) return
  const id = current.sessionId
  deleting.value = true
  try {
    await remove(id)
    summary.value = applySessionDeletion([], summary.value, id).summary
    if (route.name === 'sessione' && route.params.id === id) {
      await router.replace('/storico')
    }
    notifySessionDeleted()
  } catch {
    reportError(STORAGE_ERROR)
  } finally {
    deleting.value = false
  }
}
</script>

<template>
  <Transition name="toast">
    <div
      v-if="toast"
      class="toast"
      :class="{ 'toast-quiet': toast.kind === 'deleted' }"
      role="status"
      aria-live="polite"
    >
      <p class="toast-message">{{ toast.kind === 'saved' ? 'Sessione salvata' : 'Sessione eliminata' }}</p>
      <button
        v-if="toast.kind === 'saved'"
        type="button"
        class="toast-action"
        :disabled="deleting"
        @click="onDelete"
      >
        Elimina
      </button>
      <button
        v-if="toast.kind === 'saved'"
        type="button"
        class="toast-close"
        aria-label="Chiudi"
        :disabled="deleting"
        @click="dismiss"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  </Transition>
</template>
