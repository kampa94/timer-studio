import Dexie, { type Table } from 'dexie'
import type { ActiveSession, SavedSession, Settings } from '../domain/types'

export class TimerStudioDB extends Dexie {
  sessions!: Table<SavedSession, string>
  activeSession!: Table<ActiveSession, string>
  settings!: Table<Settings, string>

  constructor(name = 'timer-studio') {
    super(name)
    this.version(1).stores({
      sessions: 'id, subject, endedAt',
      activeSession: 'key',
      settings: 'id',
    })
  }
}

export const db = new TimerStudioDB()
