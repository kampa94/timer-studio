import { ref } from 'vue'
import { reduceToast, toastAfterClose, type ToastState } from '../domain/sessionUndo'

const toast = ref<ToastState | null>(null)
let timer = 0

function arm(state: ToastState | null, now = Date.now()): void {
  window.clearTimeout(timer)
  toast.value = state
  if (!state) return
  const delay = Math.max(0, state.expiresAt - now)
  timer = window.setTimeout(() => {
    arm(reduceToast(toast.value, { type: 'expire' }, Date.now()))
  }, delay)
}

export function notifySessionSaved(sessionId: string, now = Date.now()): void {
  arm(toastAfterClose(sessionId, now), now)
}

export function dismissSessionToast(): void {
  arm(reduceToast(toast.value, { type: 'dismiss' }, Date.now()))
}

export function notifySessionDeleted(now = Date.now()): void {
  const base: ToastState = toast.value?.kind === 'saved'
    ? toast.value
    : { kind: 'saved', sessionId: '', expiresAt: now }
  arm(reduceToast(base, { type: 'delete' }, now), now)
}

export function useSessionToast() {
  return {
    toast,
    dismiss: dismissSessionToast,
  }
}
