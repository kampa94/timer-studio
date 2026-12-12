import { displaySubject } from './format'
import type { DashboardStats, PeriodFilter, SavedSession, SubjectBreakdown } from './dashboardTypes'

const DAY_MS = 24 * 60 * 60 * 1000

export function subjectKey(subject: string): string {
  return subject.trim().toLocaleLowerCase('it')
}

export function isWithinPeriod(endedAt: number, period: PeriodFilter, nowMs: number): boolean {
  if (period === 'all') return true
  const windowMs = period === 'week' ? 7 * DAY_MS : 30 * DAY_MS
  return endedAt >= nowMs - windowMs && endedAt <= nowMs
}

export function matchesSubject(session: Pick<SavedSession, 'subject'>, subject: string | null): boolean {
  if (!subject) return true
  return subjectKey(session.subject) === subjectKey(subject)
}

export function filterSessions(
  sessions: readonly SavedSession[],
  options: { period: PeriodFilter; subject: string | null; nowMs: number },
): SavedSession[] {
  return sessions.filter((session) =>
    isWithinPeriod(session.endedAt, options.period, options.nowMs)
    && matchesSubject(session, options.subject),
  )
}

export function listSubjects(sessions: readonly SavedSession[]): string[] {
  const ordered = [...sessions].sort((a, b) => b.endedAt - a.endedAt)
  const seen = new Map<string, string>()
  for (const session of ordered) {
    const trimmed = session.subject.trim()
    if (!trimmed) continue
    const key = subjectKey(trimmed)
    if (!seen.has(key)) seen.set(key, trimmed)
  }
  return [...seen.values()]
}

export function suggestSubjects(subjects: readonly string[], query: string, limit = 6): string[] {
  const needle = query.trim().toLocaleLowerCase('it')
  const pool = needle
    ? subjects.filter((subject) => subject.toLocaleLowerCase('it').includes(needle))
    : subjects
  return pool.slice(0, limit)
}

export function aggregateSessions(sessions: readonly SavedSession[]): DashboardStats {
  const ordered = [...sessions].sort((a, b) => b.endedAt - a.endedAt)
  const groups = new Map<string, { label: string; items: SavedSession[] }>()

  for (const session of ordered) {
    const key = subjectKey(session.subject) || '\0empty'
    const existing = groups.get(key)
    if (existing) {
      existing.items.push(session)
    } else {
      groups.set(key, { label: displaySubject(session.subject), items: [session] })
    }
  }

  const bySubject: SubjectBreakdown[] = [...groups.values()]
    .map((group) => ({
      subject: group.label,
      sessionCount: group.items.length,
      avgStudyMs: average(group.items.map((item) => item.studyMs)),
      avgPauseMs: average(group.items.map((item) => item.pauseMs)),
      avgDeltaMs: average(group.items.map((item) => item.deltaMs)),
    }))
    .sort((a, b) => b.sessionCount - a.sessionCount || a.subject.localeCompare(b.subject, 'it'))

  return {
    sessionCount: sessions.length,
    avgStudyMs: average(sessions.map((session) => session.studyMs)),
    avgPauseMs: average(sessions.map((session) => session.pauseMs)),
    avgDeltaMs: average(sessions.map((session) => session.deltaMs)),
    bySubject,
  }
}

function average(values: number[]): number {
  if (values.length === 0) return 0
  let sum = 0
  for (const value of values) sum += value
  return sum / values.length
}
