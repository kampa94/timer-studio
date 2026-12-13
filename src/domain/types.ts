import { DEFAULT_DURATION_MINUTES } from './duration'

export type SegmentKind = 'study' | 'pause'

/** A half-open interval. `endMs === null` means the segment is still running. */
export interface Segment {
  kind: SegmentKind
  startMs: number
  endMs: number | null
}

export interface ClosedSegment {
  kind: SegmentKind
  startMs: number
  endMs: number
}

/**
 * The session currently on the clock.
 * Persisted on every transition so a reload can rebuild the counters from timestamps.
 */
export interface ActiveSession {
  key: 'current'
  id: string
  subject: string
  plannedDurationMs: number
  startedAt: number
  segments: Segment[]
  bellPlayed: boolean
  createdAt: number
}

export interface SavedSession {
  id: string
  subject: string
  plannedDurationMs: number
  startedAt: number
  endedAt: number
  segments: ClosedSegment[]
  studyMs: number
  pauseMs: number
  totalMs: number
  /** Tempo totale − durata prevista. Negativo se la sessione è chiusa in anticipo. */
  deltaMs: number
  notes: string
  bellRang: boolean
}

export type Theme = 'light' | 'dark'

export interface Settings {
  id: 'settings'
  defaultDurationMinutes: number
  theme: Theme
  keepScreenAwake: boolean
  /** "Stai ancora studiando?" after a stretch of effective study. Off unless the device opts in. */
  presenceCheckEnabled: boolean
  /** Minutes of effective study between check-ins. */
  presenceCheckIntervalMinutes: number
}

export const PRESENCE_INTERVAL_DEFAULT_MINUTES = 30
export const PRESENCE_INTERVAL_MIN_MINUTES = 1
export const PRESENCE_INTERVAL_MAX_MINUTES = 240

export const DEFAULT_SETTINGS: Settings = {
  id: 'settings',
  defaultDurationMinutes: DEFAULT_DURATION_MINUTES,
  theme: 'light',
  keepScreenAwake: false,
  presenceCheckEnabled: false,
  presenceCheckIntervalMinutes: PRESENCE_INTERVAL_DEFAULT_MINUTES,
}

export type SessionPhase = 'study' | 'pause' | 'idle'

export interface TimerSnapshot {
  phase: SessionPhase
  totalMs: number
  studyMs: number
  pauseMs: number
  targetReached: boolean
  deltaMs: number
}

export type PeriodFilter = 'all' | 'week' | 'month'

export const NOTE_MAX_LENGTH = 500
export const SUBJECT_MAX_LENGTH = 80
export const ACTIVE_SESSION_KEY = 'current' as const
