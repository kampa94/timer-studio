import { computed, ref, watch } from 'vue'
import { playCheckInChime } from '../audio/bell'
import {
  CHECK_IN_NOTICE,
  cancelCheckIn,
  checkInSecondsLeft,
  confirmCheckIn,
  createCheckInState,
  dismissCheckInNotice,
  pauseFromCheckIn,
  stepCheckIn,
  type CheckInState,
} from '../domain/checkIn'
import type { SessionPhase } from '../domain/types'
import { useSettings } from './useSettings'
import { useTimer } from './useTimer'

const checkIn = ref<CheckInState>(createCheckInState())
const held = ref(false)
let installed = false
let posted: Notification | null = null

function closePresenceNotification(): void {
  posted?.close()
  posted = null
}

function notifyPresence(title: string, body: string): void {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return
  if (Notification.permission !== 'granted') return
  if (document.visibilityState === 'visible') return
  try {
    closePresenceNotification()
    posted = new Notification(title, {
      body,
      lang: 'it',
      tag: 'timer-studio-presenza',
    })
  } catch {
    posted = null
  }
}

export function setPresenceCheckHeld(value: boolean): void {
  held.value = value
}

/** Chiudi while the popup is open: dismiss it and cancel the 30 second timer. */
export function cancelPresenceCheck(): void {
  checkIn.value = cancelCheckIn(checkIn.value)
  closePresenceNotification()
}

/** Esci senza salvare: drop the popup, its countdown, and any automatic-pause notice. */
export function resetPresenceCheck(): void {
  checkIn.value = createCheckInState()
  closePresenceNotification()
}

export function installCheckIn(): void {
  if (installed) return
  installed = true
  const { settings } = useSettings()
  const { nowMs, snapshot, pause } = useTimer()

  watch(
    () => ({
      nowMs: nowMs.value,
      phase: (snapshot.value?.phase ?? 'idle') as SessionPhase,
      enabled: settings.value.presenceCheckEnabled,
      intervalMs: settings.value.presenceCheckIntervalMinutes * 60_000,
      held: held.value,
    }),
    (input) => {
      const step = stepCheckIn(checkIn.value, input)
      checkIn.value = step.state
      if (step.effect === 'chime') {
        playCheckInChime()
        notifyPresence('Stai ancora studiando?', 'Rispondi entro 30 secondi, oppure il timer passa in pausa.')
      }
      if (step.effect === 'missed') {
        playCheckInChime()
        notifyPresence('Pausa automatica', CHECK_IN_NOTICE)
      }
      if (step.effect === 'auto-pause' || step.effect === 'missed') {
        if (step.effect === 'auto-pause') closePresenceNotification()
        void pause()
      }
    },
    { immediate: true },
  )
}

export function useCheckIn() {
  const { nowMs, pause } = useTimer()
  const open = computed(() => checkIn.value.open)
  const notice = computed(() => checkIn.value.notice)
  const secondsLeft = computed(() => checkInSecondsLeft(checkIn.value.deadlineMs, nowMs.value))

  function confirmStudying(): void {
    checkIn.value = confirmCheckIn(checkIn.value, Date.now())
    closePresenceNotification()
  }

  async function choosePause(): Promise<void> {
    checkIn.value = pauseFromCheckIn(checkIn.value)
    closePresenceNotification()
    await pause()
  }

  function dismissNotice(): void {
    checkIn.value = dismissCheckInNotice(checkIn.value)
  }

  return { open, notice, secondsLeft, confirmStudying, choosePause, dismissNotice }
}
