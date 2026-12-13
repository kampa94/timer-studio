import { reactive } from 'vue'
import { describe, expect, it } from 'vitest'
import { shouldRingBell } from './bell'
import {
  closeSession,
  createSession,
  currentPhase,
  deriveSnapshot,
  isUsableActiveSession,
  markBell,
  pauseSession,
  phaseActionLabel,
  resumeSession,
  sumSegments,
  totalElapsed,
} from './timer'

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE

describe('timer math', () => {
  it('starts in study, trims the subject, and keeps every counter at zero at the start instant', () => {
    const session = createSession({
      id: 's1',
      subject: '  Storia medievale  ',
      plannedDurationMs: 3 * HOUR,
      nowMs: 1_000,
    })

    expect(session.subject).toBe('Storia medievale')
    expect(session.startedAt).toBe(1_000)
    expect(session.segments).toEqual([{ kind: 'study', startMs: 1_000, endMs: null }])

    const snap = deriveSnapshot(session, 1_000)
    expect(snap.totalMs).toBe(0)
    expect(snap.studyMs).toBe(0)
    expect(snap.pauseMs).toBe(0)
    expect(snap.phase).toBe('study')
    expect(snap.targetReached).toBe(false)
  })

  it('counts total time up from the start and does not stop it while paused', () => {
    const start = 10_000
    let session = createSession({
      id: 's2',
      subject: 'Latino',
      plannedDurationMs: 2 * HOUR,
      nowMs: start,
    })
    session = pauseSession(session, start + 10 * MINUTE)

    const whilePaused = deriveSnapshot(session, start + 25 * MINUTE)
    expect(whilePaused.phase).toBe('pause')
    expect(whilePaused.totalMs).toBe(25 * MINUTE)
    expect(whilePaused.studyMs).toBe(10 * MINUTE)
    expect(whilePaused.pauseMs).toBe(15 * MINUTE)
    expect(totalElapsed(session, start + 25 * MINUTE)).toBe(whilePaused.studyMs + whilePaused.pauseMs)
  })

  it('accumulates study and pause on alternating segments without gaps', () => {
    const start = 5_000
    let session = createSession({
      id: 's3',
      subject: 'Analisi',
      plannedDurationMs: HOUR,
      nowMs: start,
    })
    session = pauseSession(session, start + 1_000)
    session = resumeSession(session, start + 2_500)
    session = pauseSession(session, start + 4_000)

    expect(session.segments.map((segment) => [segment.kind, segment.startMs, segment.endMs])).toEqual([
      ['study', start, start + 1_000],
      ['pause', start + 1_000, start + 2_500],
      ['study', start + 2_500, start + 4_000],
      ['pause', start + 4_000, null],
    ])

    const snap = deriveSnapshot(session, start + 9_000)
    expect(snap.studyMs).toBe(2_500)
    expect(snap.pauseMs).toBe(6_500)
    expect(snap.totalMs).toBe(9_000)
    expect(snap.studyMs + snap.pauseMs).toBe(snap.totalMs)
  })

  it('labels the single control Start, Pausetta?, or Sono concentrato a bomba!', () => {
    expect(phaseActionLabel('idle')).toBe('Start')
    expect(phaseActionLabel('study')).toBe('Pausetta?')
    expect(phaseActionLabel('pause')).toBe('Sono concentrato a bomba!')
  })

  it('opens study again when the session is idle, without moving the start', () => {
    const session = createSession({
      id: 'idle',
      subject: 'Logica',
      plannedDurationMs: HOUR,
      nowMs: 0,
    })
    const idle = {
      ...session,
      segments: [{ kind: 'study' as const, startMs: 0, endMs: 4_000 }],
    }
    expect(currentPhase(idle.segments)).toBe('idle')

    const resumed = resumeSession(idle, 9_000)
    expect(resumed.startedAt).toBe(0)
    expect(currentPhase(resumed.segments)).toBe('study')
    expect(resumed.segments.at(-1)).toEqual({ kind: 'study', startMs: 9_000, endMs: null })
    const snap = deriveSnapshot(resumed, 9_000)
    expect(snap.totalMs).toBe(9_000)
    expect(snap.studyMs).toBe(4_000)
  })

  it('ignores a second pause or a resume that does not match the open segment', () => {
    const start = 0
    const session = createSession({
      id: 's4',
      subject: 'Fisica',
      plannedDurationMs: HOUR,
      nowMs: start,
    })
    const paused = pauseSession(session, 1_000)
    expect(pauseSession(paused, 2_000)).toBe(paused)
    expect(resumeSession(session, 500)).toBe(session)
    expect(currentPhase(session.segments)).toBe('study')
  })

  it('does not cap pause time', () => {
    const start = 0
    let session = createSession({
      id: 's5',
      subject: 'Chimica',
      plannedDurationMs: HOUR,
      nowMs: start,
    })
    session = pauseSession(session, 5 * MINUTE)
    const hundredHours = 100 * HOUR
    const snap = deriveSnapshot(session, hundredHours)
    expect(snap.pauseMs).toBe(hundredHours - 5 * MINUTE)
    expect(snap.totalMs).toBe(hundredHours)
  })
})

describe('crash recovery', () => {
  it('rebuilds all three counters to the millisecond after a reload during pause', () => {
    const start = 1_700_000_000_000
    let session = createSession({
      id: 'crash-pause',
      subject: 'Diritto',
      plannedDurationMs: 45 * MINUTE,
      nowMs: start,
    })
    session = pauseSession(session, start + 12 * MINUTE + 4_000)
    // Persisted as-is. The tab is gone until this later instant.
    const recoveredAt = start + 20 * MINUTE + 500
    const snap = deriveSnapshot(session, recoveredAt)

    expect(snap.phase).toBe('pause')
    expect(snap.totalMs).toBe(20 * MINUTE + 500)
    expect(snap.studyMs).toBe(12 * MINUTE + 4_000)
    expect(snap.pauseMs).toBe(8 * MINUTE - 3_500)
    expect(session.segments[1]?.endMs).toBeNull()
  })

  it('keeps counting study through the time the app was closed', () => {
    const start = 50_000
    const session = createSession({
      id: 'crash-study',
      subject: 'Geometria',
      plannedDurationMs: HOUR,
      nowMs: start,
    })
    const recoveredAt = start + 17 * MINUTE + 250
    const snap = deriveSnapshot(session, recoveredAt)

    expect(snap.phase).toBe('study')
    expect(snap.totalMs).toBe(17 * MINUTE + 250)
    expect(snap.studyMs).toBe(17 * MINUTE + 250)
    expect(snap.pauseMs).toBe(0)
    expect(sumSegments(session.segments, 'study', recoveredAt)).toBe(snap.studyMs)
  })

  it('closes the open segment at the save instant and stores scarto as total minus planned', () => {
    const start = 0
    let session = createSession({
      id: 'close-me',
      subject: '  Filosofia  ',
      plannedDurationMs: 30 * MINUTE,
      nowMs: start,
    })
    session = pauseSession(session, 18 * MINUTE)
    const saved = closeSession(session, 26 * MINUTE)

    expect(saved.subject).toBe('Filosofia')
    expect(saved.segments.every((segment) => typeof segment.endMs === 'number')).toBe(true)
    expect(saved.studyMs).toBe(18 * MINUTE)
    expect(saved.pauseMs).toBe(8 * MINUTE)
    expect(saved.totalMs).toBe(26 * MINUTE)
    expect(saved.deltaMs).toBe(26 * MINUTE - 30 * MINUTE)
    expect(saved.notes).toBe('')
    expect(saved.bellRang).toBe(false)
    expect(saved.endedAt).toBe(26 * MINUTE)
  })

  it('stays structured-cloneable after pause and resume when the live session is reactive', () => {
    const start = 0
    const created = reactive(createSession({
      id: 'clone',
      subject: 'Analisi',
      plannedDurationMs: 30 * MINUTE,
      nowMs: start,
    }))
    const paused = pauseSession(created, 5_000)
    const resumed = resumeSession(reactive(paused), 8_000)
    const marked = markBell(reactive(resumed), 30 * MINUTE)

    expect(() => structuredClone(paused)).not.toThrow()
    expect(() => structuredClone(resumed)).not.toThrow()
    expect(() => structuredClone(marked.session)).not.toThrow()
    expect(resumed.segments.map((segment) => segment.kind)).toEqual(['study', 'pause', 'study'])
    expect(marked.session.bellPlayed).toBe(true)
  })

  it('accepts a real session and rejects a record that cannot be recovered', () => {
    const session = createSession({
      id: 'ok',
      subject: 'Logica',
      plannedDurationMs: HOUR,
      nowMs: 10,
    })
    expect(isUsableActiveSession(session)).toBe(true)
    expect(isUsableActiveSession(null)).toBe(false)
    expect(isUsableActiveSession({ ...session, segments: [] })).toBe(false)
  })
})

describe('campanella', () => {
  it('does not ring before total time reaches the plan', () => {
    const session = createSession({
      id: 'bell-early',
      subject: 'Greco',
      plannedDurationMs: 30 * MINUTE,
      nowMs: 0,
    })
    const marked = markBell(session, 30 * MINUTE - 1)
    expect(shouldRingBell({
      totalMs: 30 * MINUTE - 1,
      plannedDurationMs: 30 * MINUTE,
      bellPlayed: false,
    })).toBe(false)
    expect(marked.justRang).toBe(false)
    expect(marked.session).toBe(session)
    expect(session.bellPlayed).toBe(false)
  })

  it('rings when total time reaches the plan even if the session is paused, and only once', () => {
    let session = createSession({
      id: 'bell-pause',
      subject: 'Greco',
      plannedDurationMs: 30 * MINUTE,
      nowMs: 0,
    })
    session = pauseSession(session, 10 * MINUTE)

    const atTarget = markBell(session, 30 * MINUTE)
    expect(atTarget.justRang).toBe(true)
    expect(atTarget.session.bellPlayed).toBe(true)
    expect(currentPhase(atTarget.session.segments)).toBe('pause')
    expect(session.bellPlayed).toBe(false)

    const again = markBell(atTarget.session, 45 * MINUTE)
    expect(again.justRang).toBe(false)
    expect(again.session).toBe(atTarget.session)

    const snap = deriveSnapshot(atTarget.session, 45 * MINUTE)
    expect(snap.targetReached).toBe(true)
    expect(snap.totalMs).toBe(45 * MINUTE)
    expect(snap.pauseMs).toBe(35 * MINUTE)
  })

  it('marks a closed session as rung when the total met the plan, including while paused', () => {
    let session = createSession({
      id: 'bell-close',
      subject: 'Arte',
      plannedDurationMs: 15 * MINUTE,
      nowMs: 0,
    })
    session = pauseSession(session, 4 * MINUTE)
    const saved = closeSession(session, 15 * MINUTE)
    expect(saved.bellRang).toBe(true)
    expect(saved.deltaMs).toBe(0)
  })
})
