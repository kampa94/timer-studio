import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { parseSessionsCsv, planSessionImport, serializeSessionsCsv } from './backup'
import type { SavedSession } from './types'
import { IndexedDbSessionRepository } from '../storage/indexedDbSessionRepository'
import { TimerStudioDB } from '../storage/db'

function session(overrides: Partial<SavedSession> & Pick<SavedSession, 'id'>): SavedSession {
  return {
    subject: 'Latino',
    plannedDurationMs: 90 * 60_000,
    startedAt: Date.UTC(2026, 11, 12, 15, 0) + 125,
    endedAt: Date.UTC(2026, 11, 12, 16, 30) + 125,
    segments: [
      { kind: 'study', startMs: Date.UTC(2026, 11, 12, 15, 0) + 125, endMs: Date.UTC(2026, 11, 12, 16, 0) },
      { kind: 'pause', startMs: Date.UTC(2026, 11, 12, 16, 0), endMs: Date.UTC(2026, 11, 12, 16, 10) + 40 },
      { kind: 'study', startMs: Date.UTC(2026, 11, 12, 16, 10) + 40, endMs: Date.UTC(2026, 11, 12, 16, 30) + 125 },
    ],
    studyMs: 80 * 60_000 + 85,
    pauseMs: 10 * 60_000 + 40,
    totalMs: 90 * 60_000,
    deltaMs: 0,
    notes: 'Ha detto "ok", poi\npausa; breve',
    bellRang: true,
    ...overrides,
  }
}

function byId(sessions: readonly SavedSession[]): SavedSession[] {
  return [...sessions].sort((left, right) => left.id.localeCompare(right.id))
}

describe('CSV round-trip in IndexedDB', () => {
  const databases: TimerStudioDB[] = []

  afterEach(async () => {
    await Promise.all(databases.splice(0).map((database) => database.delete()))
  })

  it('imports an export into an empty database and ignores a second import', async () => {
    const original = [
      session({ id: 'latin', subject: 'Latino' }),
      session({
        id: 'empty-subject',
        subject: '',
        notes: '',
        bellRang: false,
        endedAt: Date.UTC(2026, 11, 13, 9, 0),
        deltaMs: 5 * 60_000 + 20,
      }),
    ]
    const database = new TimerStudioDB(`timer-studio-csv-${crypto.randomUUID()}`)
    databases.push(database)
    const repository = new IndexedDbSessionRepository(database)

    const csv = serializeSessionsCsv(original, 'UTC')
    const parsed = parseSessionsCsv(csv)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return

    const empty = await repository.listSessions()
    expect(empty).toEqual([])
    const first = planSessionImport(empty, parsed.sessions)
    await repository.putSessions(first.toInsert)
    expect(byId(await repository.listSessions())).toEqual(byId(original))

    const stored = await repository.listSessions()
    const second = planSessionImport(stored, parsed.sessions)
    expect(second.toInsert).toEqual([])
    expect(second.imported).toBe(0)
    expect(second.skipped).toBe(original.length)
    await repository.putSessions(second.toInsert)
    expect(byId(await repository.listSessions())).toEqual(byId(original))
  })
})
