import { normalizeSettings } from '../domain/settings'
import type { Settings } from '../domain/types'
import { mirrorTheme } from '../theme'
import type { TimerStudioDB } from './db'
import type { SettingsRepository } from './repositories'

export class IndexedDbSettingsRepository implements SettingsRepository {
  constructor(private readonly database: TimerStudioDB) {}

  async get(): Promise<Settings> {
    const row = await this.database.settings.get('settings')
    const normalized = normalizeSettings(row)
    if (
      !row
      || row.theme !== normalized.theme
      || row.defaultDurationMinutes !== normalized.defaultDurationMinutes
      || row.keepScreenAwake !== normalized.keepScreenAwake
      || row.presenceCheckEnabled !== normalized.presenceCheckEnabled
      || row.presenceCheckIntervalMinutes !== normalized.presenceCheckIntervalMinutes
    ) {
      await this.database.settings.put(normalized)
    }
    mirrorTheme(normalized.theme)
    return normalized
  }

  async save(settings: Settings): Promise<void> {
    const normalized = normalizeSettings(settings)
    await this.database.settings.put(normalized)
    mirrorTheme(normalized.theme)
  }
}
