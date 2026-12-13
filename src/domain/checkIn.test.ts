import { describe, expect, it } from 'vitest'
import {
  CHECK_IN_NOTICE,
  CHECK_IN_RESPONSE_MS,
  cancelCheckIn,
  checkInSecondsLeft,
  confirmCheckIn,
  createCheckInState,
  dismissCheckInNotice,
  pauseFromCheckIn,
  stepCheckIn,
  type CheckInInput,
  type CheckInState,
} from './checkIn'

const MINUTE = 60_000
const INTERVAL = 30 * MINUTE

function at(state: CheckInState, overrides: Partial<CheckInInput> & Pick<CheckInInput, 'nowMs' | 'phase'>): ReturnType<typeof stepCheckIn> {
  return stepCheckIn(state, {
    enabled: true,
    intervalMs: INTERVAL,
    held: false,
    ...overrides,
  })
}

describe('presence check-in', () => {
  it('counts only study time, and never opens while paused, stopped, or disabled', () => {
    let state = createCheckInState()
    state = at(state, { nowMs: 0, phase: 'study' }).state
    state = at(state, { nowMs: 10 * MINUTE, phase: 'study' }).state
    expect(state.open).toBe(false)
    expect(state.accruedMs).toBe(10 * MINUTE)

    state = at(state, { nowMs: 10 * MINUTE, phase: 'pause' }).state
    expect(state.accruedMs).toBe(10 * MINUTE)
    expect(state.open).toBe(false)

    const muchLater = at(state, { nowMs: 10 * MINUTE + 3 * 60 * MINUTE, phase: 'pause' })
    expect(muchLater.state.accruedMs).toBe(10 * MINUTE)
    expect(muchLater.state.open).toBe(false)
    expect(muchLater.effect).toBe('none')

    const resumed = at(muchLater.state, { nowMs: 10 * MINUTE + 3 * 60 * MINUTE, phase: 'study' }).state
    const stillShort = at(resumed, { nowMs: 25 * MINUTE + 3 * 60 * MINUTE, phase: 'study' })
    expect(stillShort.state.open).toBe(false)
    expect(stillShort.state.accruedMs).toBe(25 * MINUTE)

    expect(at(stillShort.state, { nowMs: 40 * MINUTE, phase: 'idle' }).state).toEqual(createCheckInState())
    const disabled = at(stillShort.state, { nowMs: 40 * MINUTE, phase: 'study', enabled: false })
    expect(disabled.state.open).toBe(false)
    expect(disabled.state.accruedMs).toBe(0)
  })

  it('opens when effective study reaches the interval, and confirm starts a new cycle', () => {
    let state = createCheckInState()
    state = at(state, { nowMs: 0, phase: 'study' }).state
    const early = at(state, { nowMs: INTERVAL - 1, phase: 'study' })
    expect(early.state.open).toBe(false)

    const opened = at(early.state, { nowMs: INTERVAL, phase: 'study' })
    expect(opened.effect).toBe('chime')
    expect(opened.state.open).toBe(true)
    expect(opened.state.deadlineMs).toBe(INTERVAL + CHECK_IN_RESPONSE_MS)
    expect(checkInSecondsLeft(opened.state.deadlineMs, INTERVAL)).toBe(30)

    const waiting = at(opened.state, { nowMs: INTERVAL + 10_000, phase: 'study' })
    expect(waiting.effect).toBe('none')
    expect(waiting.state.open).toBe(true)
    expect(checkInSecondsLeft(waiting.state.deadlineMs, INTERVAL + 10_000)).toBe(20)

    const confirmed = confirmCheckIn(waiting.state, INTERVAL + 10_000)
    expect(confirmed.open).toBe(false)
    expect(confirmed.accruedMs).toBe(0)
    expect(confirmed.deadlineMs).toBeNull()

    const againEarly = at(confirmed, { nowMs: INTERVAL + 10_000 + INTERVAL - 1, phase: 'study' })
    expect(againEarly.state.open).toBe(false)
    const again = at(againEarly.state, { nowMs: INTERVAL + 10_000 + INTERVAL, phase: 'study' })
    expect(again.effect).toBe('chime')
    expect(again.state.open).toBe(true)
  })

  it('auto-pauses with a notice when the 30 seconds expire, including a missed window', () => {
    let state = createCheckInState()
    state = at(state, { nowMs: 0, phase: 'study' }).state
    state = at(state, { nowMs: INTERVAL, phase: 'study' }).state
    expect(state.open).toBe(true)

    const expired = at(state, { nowMs: INTERVAL + CHECK_IN_RESPONSE_MS, phase: 'study' })
    expect(expired.effect).toBe('auto-pause')
    expect(expired.state.open).toBe(false)
    expect(expired.state.deadlineMs).toBeNull()
    expect(expired.state.notice).toBe(CHECK_IN_NOTICE)
    expect(expired.state.autoPause).toBe(true)

    const retry = at(expired.state, { nowMs: INTERVAL + CHECK_IN_RESPONSE_MS + 200, phase: 'study' })
    expect(retry.effect).toBe('auto-pause')
    const paused = at(retry.state, { nowMs: INTERVAL + CHECK_IN_RESPONSE_MS + 200, phase: 'pause' })
    expect(paused.effect).toBe('none')
    expect(paused.state.autoPause).toBe(false)
    expect(paused.state.notice).toBe(CHECK_IN_NOTICE)
    expect(dismissCheckInNotice(paused.state).notice).toBeNull()

    let jumped = createCheckInState()
    jumped = at(jumped, { nowMs: 1_000, phase: 'study' }).state
    const missed = at(jumped, { nowMs: 1_000 + INTERVAL + CHECK_IN_RESPONSE_MS, phase: 'study' })
    expect(missed.effect).toBe('missed')
    expect(missed.state.open).toBe(false)
    expect(missed.state.notice).toBe(CHECK_IN_NOTICE)
    expect(missed.state.autoPause).toBe(true)
  })

  it('clears the popup when the session is paused or closed, and when Chiudi cancels it', () => {
    let state = createCheckInState()
    state = at(state, { nowMs: 0, phase: 'study' }).state
    state = at(state, { nowMs: INTERVAL, phase: 'study' }).state
    expect(state.open).toBe(true)

    const manualPause = at(state, { nowMs: INTERVAL + 5_000, phase: 'pause' })
    expect(manualPause.state.open).toBe(false)
    expect(manualPause.state.deadlineMs).toBeNull()
    expect(manualPause.state.notice).toBeNull()
    expect(manualPause.state.autoPause).toBe(false)
    expect(manualPause.effect).toBe('none')

    const closed = at(state, { nowMs: INTERVAL + 5_000, phase: 'idle' })
    expect(closed.state).toEqual(createCheckInState())

    const cancelled = cancelCheckIn(state)
    expect(cancelled.open).toBe(false)
    expect(cancelled.deadlineMs).toBeNull()
    expect(cancelCheckIn(cancelled)).toBe(cancelled)

    const chosePause = pauseFromCheckIn(state)
    expect(chosePause.open).toBe(false)
    expect(chosePause.notice).toBeNull()
    expect(pauseFromCheckIn(chosePause)).toBe(chosePause)
    expect(confirmCheckIn(chosePause, INTERVAL)).toBe(chosePause)
  })

  it('does not fire or expire while the close confirmation is holding the check', () => {
    let state = createCheckInState()
    state = at(state, { nowMs: 0, phase: 'study' }).state
    state = at(state, { nowMs: INTERVAL - 5_000, phase: 'study' }).state
    const held = at(state, { nowMs: INTERVAL - 5_000, phase: 'study', held: true })
    expect(held.state.open).toBe(false)
    expect(held.state.accruedMs).toBe(INTERVAL - 5_000)
    const stillHeld = at(held.state, { nowMs: INTERVAL + MINUTE, phase: 'study', held: true })
    expect(stillHeld.state.open).toBe(false)
    expect(stillHeld.state.accruedMs).toBe(INTERVAL - 5_000)

    const released = at(stillHeld.state, { nowMs: INTERVAL + MINUTE, phase: 'study', held: false })
    const stillClosed = at(released.state, { nowMs: INTERVAL + MINUTE + 4_000, phase: 'study' })
    expect(stillClosed.state.open).toBe(false)

    const opened = at(state, { nowMs: INTERVAL, phase: 'study' }).state
    const heldOpen = at(opened, { nowMs: INTERVAL + CHECK_IN_RESPONSE_MS + 5_000, phase: 'study', held: true })
    expect(heldOpen.state.open).toBe(false)
    expect(heldOpen.state.autoPause).toBe(false)
    expect(heldOpen.effect).toBe('none')
  })
})
