import { describe, expect, it } from 'vitest'
import { aggregateSessions, filterSessions, listSubjects, suggestSubjects } from './dashboard'
import type { ClosedSegment, SavedSession } from './types'

const MINUTE = 60 * 1000
const DAY = 24 * 60 * 60 * 1000
const NOW = Date.UTC(2026, 11, 12, 18, 0, 0)

function saved(partial: {
  id: string
  endedAt: number
  studyMs: number
  pauseMs: number
  plannedDurationMs: number
  subject?: string
  totalMs?: number
  deltaMs?: number
}): SavedSession {
  const totalMs = partial.totalMs ?? partial.studyMs + partial.pauseMs
  const segments: ClosedSegment[] = []
  return {
    id: partial.id,
    subject: partial.subject ?? 'Materia',
    plannedDurationMs: partial.plannedDurationMs,
    startedAt: partial.endedAt - totalMs,
    endedAt: partial.endedAt,
    segments,
    studyMs: partial.studyMs,
    pauseMs: partial.pauseMs,
    totalMs,
    deltaMs: partial.deltaMs ?? totalMs - partial.plannedDurationMs,
    notes: '',
    bellRang: totalMs >= partial.plannedDurationMs,
  }
}

describe('dashboard aggregation', () => {
  const sessions = [
    saved({
      id: 'a',
      subject: 'Storia',
      endedAt: NOW - 1 * DAY,
      studyMs: 50 * MINUTE,
      pauseMs: 10 * MINUTE,
      plannedDurationMs: 60 * MINUTE,
    }),
    saved({
      id: 'b',
      subject: 'storia',
      endedAt: NOW - 2 * DAY,
      studyMs: 70 * MINUTE,
      pauseMs: 20 * MINUTE,
      plannedDurationMs: 60 * MINUTE,
    }),
    saved({
      id: 'c',
      subject: '  Matematica ',
      endedAt: NOW - 10 * DAY,
      studyMs: 40 * MINUTE,
      pauseMs: 5 * MINUTE,
      plannedDurationMs: 45 * MINUTE,
    }),
    saved({
      id: 'd',
      subject: '',
      endedAt: NOW - 40 * DAY,
      studyMs: 10 * MINUTE,
      pauseMs: 0,
      plannedDurationMs: 30 * MINUTE,
    }),
  ]

  it('averages study, pause, and scarto, and groups subjects without case distinctions', () => {
    const stats = aggregateSessions(sessions)

    expect(stats.sessionCount).toBe(4)
    expect(stats.avgStudyMs).toBe((50 + 70 + 40 + 10) * MINUTE / 4)
    expect(stats.avgPauseMs).toBe((10 + 20 + 5) * MINUTE / 4)
    expect(stats.avgDeltaMs).toBe((0 + 30 + 0 - 20) * MINUTE / 4)

    const storia = stats.bySubject.find((row) => row.subject === 'Storia')
    expect(storia).toMatchObject({
      sessionCount: 2,
      avgStudyMs: 60 * MINUTE,
      avgPauseMs: 15 * MINUTE,
      avgDeltaMs: ((60 * MINUTE - 60 * MINUTE) + (90 * MINUTE - 60 * MINUTE)) / 2,
    })
    expect(stats.bySubject.map((row) => row.subject)).toEqual(['Storia', 'Matematica', 'Senza materia'])
  })

  it('uses the most recent casing as the subject label', () => {
    expect(listSubjects(sessions)).toEqual(['Storia', 'Matematica'])
  })

  it('filters the last week, the last month, and a subject', () => {
    const week = filterSessions(sessions, { period: 'week', subject: null, nowMs: NOW })
    expect(week.map((session) => session.id)).toEqual(['a', 'b'])

    const month = filterSessions(sessions, { period: 'month', subject: null, nowMs: NOW })
    expect(month.map((session) => session.id)).toEqual(['a', 'b', 'c'])

    const storia = filterSessions(sessions, { period: 'all', subject: 'STORIA', nowMs: NOW })
    expect(storia.map((session) => session.id)).toEqual(['a', 'b'])

    const empty = aggregateSessions([])
    expect(empty).toMatchObject({
      sessionCount: 0,
      avgStudyMs: 0,
      avgPauseMs: 0,
      avgDeltaMs: 0,
      bySubject: [],
    })
  })

  it('includes a session that ended exactly seven days ago and excludes one just older', () => {
    const onEdge = saved({
      id: 'edge',
      endedAt: NOW - 7 * DAY,
      studyMs: MINUTE,
      pauseMs: 0,
      plannedDurationMs: MINUTE,
    })
    const older = saved({
      id: 'older',
      endedAt: NOW - 7 * DAY - 1,
      studyMs: MINUTE,
      pauseMs: 0,
      plannedDurationMs: MINUTE,
    })
    const week = filterSessions([onEdge, older], { period: 'week', subject: null, nowMs: NOW })
    expect(week.map((session) => session.id)).toEqual(['edge'])
  })

  it('suggests saved subjects with a trimmed, case-insensitive contains match', () => {
    const subjects = listSubjects(sessions)
    expect(suggestSubjects(subjects, '  sto ')).toEqual(['Storia'])
    expect(suggestSubjects(subjects, 'MAT')).toEqual(['Matematica'])
    expect(suggestSubjects(subjects, 'zzz')).toEqual([])
    expect(suggestSubjects(subjects, '')).toEqual(['Storia', 'Matematica'])
  })
})
