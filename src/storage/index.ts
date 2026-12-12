import { db } from './db'
import { IndexedDbSessionRepository } from './indexedDbSessionRepository'
import { IndexedDbSettingsRepository } from './indexedDbSettingsRepository'
import type { SessionRepository, SettingsRepository } from './repositories'

export const sessionRepository: SessionRepository = new IndexedDbSessionRepository(db)
export const settingsRepository: SettingsRepository = new IndexedDbSettingsRepository(db)

export type { SessionRepository, SettingsRepository }
