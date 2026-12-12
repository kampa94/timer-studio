import type { ActiveSession, SavedSession, Settings } from '../domain/types'

/**
 * Storage boundary for Timer Studio.
 * A future Tauri build can replace these IndexedDB adapters with SQLite
 * without changing the timer math or the views.
 */
export interface SessionRepository {
  getActive(): Promise<ActiveSession | null>
  saveActive(session: ActiveSession): Promise<void>
  clearActive(): Promise<void>
  saveClosed(session: SavedSession): Promise<void>
  listSessions(): Promise<SavedSession[]>
  getSession(id: string): Promise<SavedSession | null>
  updateNotes(id: string, notes: string): Promise<void>
  deleteSession(id: string): Promise<void>
  putSessions(sessions: readonly SavedSession[]): Promise<void>
}

export interface SettingsRepository {
  get(): Promise<Settings>
  save(settings: Settings): Promise<void>
}
