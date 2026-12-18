import { computed, ref } from 'vue'
import { playBell, unlockAudio } from '../audio/bell'
import {
  closeSession,
  createSession,
  currentPhase,
  deriveSnapshot,
  isUsableActiveSession,
  markBell,
  pauseSession,
  resumeSession,
} from '../domain/timer'
import type { ActiveSession, SavedSession, SessionPhase } from '../domain/types'
import { sessionRepository } from '../storage'
import { clearError, reportError } from './appError'
import { STORAGE_ERROR } from './messages'
import { createQueue } from './queue'

const active = ref<ActiveSession | null>(null)
const summary = ref<SavedSession | null>(null)
const nowMs = ref(Date.now())
const busy = ref(false)
const ready = ref(false)
const enqueue = createQueue()
let clockStarted = false

function tick(): void {
  nowMs.value = Date.now()
  const current = active.value
  if (!current || current.bellPlayed) return
  const marked = markBell(current, nowMs.value)
  if (!marked.justRang) return
  active.value = marked.session
  const id = marked.session.id
  void enqueue(async () => {
    if (active.value?.id !== id || !active.value.bellPlayed) return
    try {
      await sessionRepository.saveActive(active.value)
    } catch {
      reportError(STORAGE_ERROR)
    }
  })
  playBell()
}

export function observedPhase(): SessionPhase {
  if (!active.value) return 'idle'
  return currentPhase(active.value.segments)
}

export function startClock(): void {
  if (clockStarted || typeof window === 'undefined') return
  clockStarted = true
  window.setInterval(tick, 200)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') tick()
  })
  tick()
}

export async function recoverActiveSession(): Promise<void> {
  try {
    const stored = await sessionRepository.getActive()
    if (isUsableActiveSession(stored)) {
      active.value = stored
      nowMs.value = Date.now()
      clearError()
    } else if (stored) {
      await sessionRepository.clearActive()
    }
  } catch {
    reportError(STORAGE_ERROR)
  } finally {
    ready.value = true
  }
}

async function transition(change: (session: ActiveSession, now: number) => ActiveSession): Promise<void> {
  const current = active.value
  if (!current || busy.value) return
  unlockAudio()
  const now = Date.now()
  const next = change(current, now)
  if (next === current) return
  active.value = next
  nowMs.value = now
  busy.value = true
  try {
    await enqueue(() => sessionRepository.saveActive(next))
    clearError()
  } catch {
    reportError(STORAGE_ERROR)
  } finally {
    busy.value = false
  }
}

export function useTimer() {
  const snapshot = computed(() => (active.value ? deriveSnapshot(active.value, nowMs.value) : null))

  async function startNew(input: { subject: string; plannedDurationMs: number }): Promise<void> {
    if (active.value || busy.value || input.plannedDurationMs < 60_000) return
    unlockAudio()
    const now = Date.now()
    const session = createSession({
      id: crypto.randomUUID(),
      subject: input.subject,
      plannedDurationMs: input.plannedDurationMs,
      nowMs: now,
    })
    active.value = session
    summary.value = null
    nowMs.value = now
    busy.value = true
    try {
      await enqueue(() => sessionRepository.saveActive(session))
      clearError()
      tick()
    } catch {
      reportError(STORAGE_ERROR)
    } finally {
      busy.value = false
    }
  }

  async function close(): Promise<SavedSession | null> {
    const current = active.value
    if (!current || busy.value) return null
    unlockAudio()
    const now = Date.now()
    const saved = closeSession(current, now)
    active.value = null
    summary.value = saved
    nowMs.value = now
    busy.value = true
    try {
      await enqueue(() => sessionRepository.saveClosed(saved))
      clearError()
      return saved
    } catch {
      active.value = current
      summary.value = null
      reportError(STORAGE_ERROR)
      return null
    } finally {
      busy.value = false
    }
  }

  /**
   * Drop the running or paused session without writing it to Storico.
   * Clears the active-session row so a reload cannot recover it, and leaves
   * no summary card. The screen wake lock follows `active` and lets go.
   */
  async function discard(): Promise<boolean> {
    const current = active.value
    if (!current || busy.value) return false
    const now = Date.now()
    active.value = null
    summary.value = null
    nowMs.value = now
    busy.value = true
    try {
      await enqueue(() => sessionRepository.clearActive())
      clearError()
      return true
    } catch {
      active.value = current
      summary.value = null
      reportError(STORAGE_ERROR)
      return false
    } finally {
      busy.value = false
    }
  }

  function dismissSummary(): void {
    summary.value = null
  }

  return {
    active,
    summary,
    snapshot,
    busy,
    ready,
    nowMs,
    startNew,
    pause: () => transition(pauseSession),
    resume: () => transition(resumeSession),
    close,
    discard,
    dismissSummary,
  }
}
