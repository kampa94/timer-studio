import { normalizeNotes } from '../domain/notes'
import { ACTIVE_SESSION_KEY, type ActiveSession, type SavedSession } from '../domain/types'
import type { TimerStudioDB } from './db'
import type { SessionRepository } from './repositories'

function plainActive(session: ActiveSession): ActiveSession {
  return {
    key: ACTIVE_SESSION_KEY,
    id: session.id,
    subject: session.subject,
    plannedDurationMs: session.plannedDurationMs,
    startedAt: session.startedAt,
    createdAt: session.createdAt,
    bellPlayed: session.bellPlayed,
    segments: session.segments.map((segment) => ({
      kind: segment.kind,
      startMs: segment.startMs,
      endMs: segment.endMs,
    })),
  }
}

function plainSaved(session: SavedSession): SavedSession {
  return {
    id: session.id,
    subject: session.subject,
    plannedDurationMs: session.plannedDurationMs,
    startedAt: session.startedAt,
    endedAt: session.endedAt,
    studyMs: session.studyMs,
    pauseMs: session.pauseMs,
    totalMs: session.totalMs,
    deltaMs: session.deltaMs,
    notes: session.notes,
    bellRang: session.bellRang,
    segments: session.segments.map((segment) => ({
      kind: segment.kind,
      startMs: segment.startMs,
      endMs: segment.endMs,
    })),
  }
}

export class IndexedDbSessionRepository implements SessionRepository {
  constructor(private readonly database: TimerStudioDB) {}

  async getActive(): Promise<ActiveSession | null> {
    const row = await this.database.activeSession.get(ACTIVE_SESSION_KEY)
    return row ?? null
  }

  async saveActive(session: ActiveSession): Promise<void> {
    await this.database.activeSession.put(plainActive(session))
  }

  async clearActive(): Promise<void> {
    await this.database.activeSession.delete(ACTIVE_SESSION_KEY)
  }

  async saveClosed(session: SavedSession): Promise<void> {
    const plain = plainSaved(session)
    await this.database.transaction('rw', this.database.sessions, this.database.activeSession, async () => {
      await this.database.sessions.put(plain)
      await this.database.activeSession.delete(ACTIVE_SESSION_KEY)
    })
  }

  async listSessions(): Promise<SavedSession[]> {
    return this.database.sessions.orderBy('endedAt').reverse().toArray()
  }

  async getSession(id: string): Promise<SavedSession | null> {
    const row = await this.database.sessions.get(id)
    return row ?? null
  }

  async updateNotes(id: string, notes: string): Promise<void> {
    const updated = await this.database.sessions.update(id, { notes: normalizeNotes(notes) })
    if (updated === 0) throw new Error('Sessione non trovata')
  }

  async deleteSession(id: string): Promise<void> {
    await this.database.sessions.delete(id)
  }

  async putSessions(sessions: readonly SavedSession[]): Promise<void> {
    if (sessions.length === 0) return
    await this.database.sessions.bulkPut(sessions.map((session) => plainSaved(session)))
  }
}
