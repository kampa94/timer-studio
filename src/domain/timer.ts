import { shouldRingBell } from './bell'
import { SUBJECT_MAX_LENGTH, type ActiveSession, type ClosedSegment, type SavedSession, type Segment, type SegmentKind, type SessionPhase, type TimerSnapshot } from './types'

export interface CreateSessionInput {
  id: string
  subject: string
  plannedDurationMs: number
  nowMs: number
}

export function segmentDuration(segment: Pick<Segment, 'startMs' | 'endMs'>, nowMs: number): number {
  const end = segment.endMs ?? nowMs
  if (!Number.isFinite(segment.startMs) || !Number.isFinite(end)) return 0
  return Math.max(0, end - segment.startMs)
}

export function sumSegments(segments: readonly Pick<Segment, 'kind' | 'startMs' | 'endMs'>[], kind: SegmentKind, nowMs: number): number {
  let total = 0
  for (const segment of segments) {
    if (segment.kind === kind) total += segmentDuration(segment, nowMs)
  }
  return total
}

export function totalElapsed(session: Pick<ActiveSession, 'startedAt'>, nowMs: number): number {
  if (!Number.isFinite(session.startedAt) || !Number.isFinite(nowMs)) return 0
  return Math.max(0, nowMs - session.startedAt)
}

export function currentPhase(segments: readonly Segment[]): SessionPhase {
  for (let index = segments.length - 1; index >= 0; index -= 1) {
    const segment = segments[index]
    if (segment && segment.endMs == null) return segment.kind
  }
  return 'idle'
}

/** Label of the single timer control. Idle is the session that has not started. */
export function phaseActionLabel(phase: SessionPhase): 'Start' | 'Pausetta?' | 'Sono concentrato a bomba!' {
  if (phase === 'study') return 'Pausetta?'
  if (phase === 'pause') return 'Sono concentrato a bomba!'
  return 'Start'
}

export function deriveSnapshot(session: ActiveSession, nowMs: number): TimerSnapshot {
  const totalMs = totalElapsed(session, nowMs)
  return {
    phase: currentPhase(session.segments),
    totalMs,
    studyMs: sumSegments(session.segments, 'study', nowMs),
    pauseMs: sumSegments(session.segments, 'pause', nowMs),
    targetReached: totalMs >= session.plannedDurationMs,
    deltaMs: totalMs - session.plannedDurationMs,
  }
}

export function createSession(input: CreateSessionInput): ActiveSession {
  const planned = Number.isFinite(input.plannedDurationMs) ? Math.max(0, input.plannedDurationMs) : 0
  return {
    key: 'current',
    id: input.id,
    subject: input.subject.trim().slice(0, SUBJECT_MAX_LENGTH),
    plannedDurationMs: planned,
    startedAt: input.nowMs,
    segments: [{ kind: 'study', startMs: input.nowMs, endMs: null }],
    bellPlayed: false,
    createdAt: input.nowMs,
  }
}

function cloneSegment(segment: Segment, endMs: number | null = segment.endMs): Segment {
  return {
    kind: segment.kind,
    startMs: segment.startMs,
    endMs,
  }
}

function closeOpenSegments(segments: readonly Segment[], nowMs: number): Segment[] {
  return segments.map((segment) => cloneSegment(
    segment,
    segment.endMs == null ? Math.max(segment.startMs, nowMs) : segment.endMs,
  ))
}

export function pauseSession(session: ActiveSession, nowMs: number): ActiveSession {
  if (currentPhase(session.segments) !== 'study') return session
  return {
    key: 'current',
    id: session.id,
    subject: session.subject,
    plannedDurationMs: session.plannedDurationMs,
    startedAt: session.startedAt,
    createdAt: session.createdAt,
    bellPlayed: session.bellPlayed,
    segments: [
      ...closeOpenSegments(session.segments, nowMs),
      { kind: 'pause', startMs: nowMs, endMs: null },
    ],
  }
}

export function resumeSession(session: ActiveSession, nowMs: number): ActiveSession {
  if (currentPhase(session.segments) === 'study') return session
  return {
    key: 'current',
    id: session.id,
    subject: session.subject,
    plannedDurationMs: session.plannedDurationMs,
    startedAt: session.startedAt,
    createdAt: session.createdAt,
    bellPlayed: session.bellPlayed,
    segments: [
      ...closeOpenSegments(session.segments, nowMs),
      { kind: 'study', startMs: nowMs, endMs: null },
    ],
  }
}

export function markBell(session: ActiveSession, nowMs: number): { session: ActiveSession; justRang: boolean } {
  const totalMs = totalElapsed(session, nowMs)
  if (!shouldRingBell({
    totalMs,
    plannedDurationMs: session.plannedDurationMs,
    bellPlayed: session.bellPlayed,
  })) {
    return { session, justRang: false }
  }
  return {
    session: {
      key: 'current',
      id: session.id,
      subject: session.subject,
      plannedDurationMs: session.plannedDurationMs,
      startedAt: session.startedAt,
      createdAt: session.createdAt,
      bellPlayed: true,
      segments: session.segments.map((segment) => cloneSegment(segment)),
    },
    justRang: true,
  }
}

export function isUsableActiveSession(session: ActiveSession | null | undefined): session is ActiveSession {
  if (!session || session.key !== 'current') return false
  if (typeof session.id !== 'string' || session.id.length === 0) return false
  if (!Number.isFinite(session.startedAt) || !Number.isFinite(session.plannedDurationMs)) return false
  if (!Array.isArray(session.segments) || session.segments.length === 0) return false
  return session.segments.every((segment) =>
    (segment.kind === 'study' || segment.kind === 'pause')
    && Number.isFinite(segment.startMs)
    && (segment.endMs === null || Number.isFinite(segment.endMs)),
  )
}

export function closeSession(session: ActiveSession, nowMs: number): SavedSession {
  const segments: ClosedSegment[] = closeOpenSegments(session.segments, nowMs).map((segment) => ({
    kind: segment.kind,
    startMs: segment.startMs,
    endMs: segment.endMs ?? nowMs,
  }))
  const studyMs = sumSegments(segments, 'study', nowMs)
  const pauseMs = sumSegments(segments, 'pause', nowMs)
  const totalMs = totalElapsed(session, nowMs)
  const marked = markBell(session, nowMs)
  return {
    id: session.id,
    subject: session.subject,
    plannedDurationMs: session.plannedDurationMs,
    startedAt: session.startedAt,
    endedAt: nowMs,
    segments,
    studyMs,
    pauseMs,
    totalMs,
    deltaMs: totalMs - session.plannedDurationMs,
    notes: '',
    bellRang: marked.session.bellPlayed,
  }
}
