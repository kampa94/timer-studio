import type { SessionPhase } from './types'

/** How long the "Stai ancora studiando?" popup waits before switching to pause. */
export const CHECK_IN_RESPONSE_MS = 30_000

export const CHECK_IN_NOTICE = 'Passato automaticamente in pausa per mancata risposta'

export interface CheckInState {
  /** Effective study time already counted toward the next check-in. */
  accruedMs: number
  /** Last instant included in `accruedMs` while studying. Null when the count is frozen. */
  markMs: number | null
  open: boolean
  deadlineMs: number | null
  notice: string | null
  /** The response window expired; keep asking the session to pause until it does. */
  autoPause: boolean
}

export interface CheckInInput {
  nowMs: number
  phase: SessionPhase
  enabled: boolean
  intervalMs: number
  /** True while the close confirmation is up, so the check-in neither fires nor expires. */
  held: boolean
}

export type CheckInEffect = 'none' | 'chime' | 'auto-pause' | 'missed'

export interface CheckInStep {
  state: CheckInState
  effect: CheckInEffect
}

export function createCheckInState(): CheckInState {
  return {
    accruedMs: 0,
    markMs: null,
    open: false,
    deadlineMs: null,
    notice: null,
    autoPause: false,
  }
}

function fresh(notice: string | null = null): CheckInState {
  return { ...createCheckInState(), notice }
}

function studySoFar(state: CheckInState, nowMs: number): number {
  if (state.markMs == null || !Number.isFinite(nowMs)) return state.accruedMs
  return state.accruedMs + Math.max(0, nowMs - state.markMs)
}

/**
 * The check-in counts only effective study time.
 * Pause freezes the count. Idle, or turning the check off, resets it.
 * A jump that already consumed the 30s response window pauses immediately.
 */
export function stepCheckIn(state: CheckInState, input: CheckInInput): CheckInStep {
  if (input.phase === 'idle') return { state: fresh(null), effect: 'none' }
  if (!input.enabled || !Number.isFinite(input.intervalMs) || input.intervalMs <= 0) {
    return { state: fresh(state.notice), effect: 'none' }
  }

  if (state.autoPause) {
    if (input.phase === 'pause') return { state: fresh(state.notice), effect: 'none' }
    return { state, effect: 'auto-pause' }
  }

  if (input.held) {
    if (state.open) return { state: fresh(state.notice), effect: 'none' }
    return {
      state: {
        ...state,
        accruedMs: studySoFar(state, input.nowMs),
        markMs: null,
        open: false,
        deadlineMs: null,
      },
      effect: 'none',
    }
  }

  if (state.open) {
    if (input.phase !== 'study') return { state: fresh(state.notice), effect: 'none' }
    if (state.deadlineMs != null && input.nowMs >= state.deadlineMs) {
      return {
        state: {
          accruedMs: 0,
          markMs: null,
          open: false,
          deadlineMs: null,
          notice: CHECK_IN_NOTICE,
          autoPause: true,
        },
        effect: 'auto-pause',
      }
    }
    return { state, effect: 'none' }
  }

  if (input.phase === 'pause') {
    return {
      state: {
        ...state,
        accruedMs: studySoFar(state, input.nowMs),
        markMs: null,
        open: false,
        deadlineMs: null,
      },
      effect: 'none',
    }
  }

  const accruedMs = studySoFar(state, input.nowMs)
  if (accruedMs >= input.intervalMs) {
    const overshoot = accruedMs - input.intervalMs
    if (overshoot >= CHECK_IN_RESPONSE_MS) {
      return {
        state: {
          accruedMs: 0,
          markMs: null,
          open: false,
          deadlineMs: null,
          notice: CHECK_IN_NOTICE,
          autoPause: true,
        },
        effect: 'missed',
      }
    }
    return {
      state: {
        accruedMs: 0,
        markMs: null,
        open: true,
        deadlineMs: input.nowMs + (CHECK_IN_RESPONSE_MS - overshoot),
        notice: null,
        autoPause: false,
      },
      effect: 'chime',
    }
  }

  return {
    state: {
      accruedMs,
      markMs: input.nowMs,
      open: false,
      deadlineMs: null,
      notice: state.notice,
      autoPause: false,
    },
    effect: 'none',
  }
}

/** "Sì, sto studiando": close the popup and start a new study interval. */
export function confirmCheckIn(state: CheckInState, nowMs: number): CheckInState {
  if (!state.open) return state
  return {
    accruedMs: 0,
    markMs: nowMs,
    open: false,
    deadlineMs: null,
    notice: null,
    autoPause: false,
  }
}

/** "Vai in pausa": close the popup without the automatic-pause notice. */
export function pauseFromCheckIn(state: CheckInState): CheckInState {
  if (!state.open) return state
  return fresh(null)
}

/** Chiudi while the popup is open: dismiss it and cancel the 30s timer. */
export function cancelCheckIn(state: CheckInState): CheckInState {
  if (!state.open) return state
  return fresh(state.notice)
}

export function dismissCheckInNotice(state: CheckInState): CheckInState {
  if (state.notice == null) return state
  return { ...state, notice: null }
}

export function checkInSecondsLeft(deadlineMs: number | null, nowMs: number): number {
  const windowSeconds = CHECK_IN_RESPONSE_MS / 1000
  if (deadlineMs == null || !Number.isFinite(nowMs)) return windowSeconds
  return Math.max(0, Math.ceil((deadlineMs - nowMs) / 1000))
}
