import { clampDurationMinutes } from './duration'
import { DEFAULT_SETTINGS, type Settings, type Theme } from './types'
export function normalizeTheme(value: unknown): Theme {
  return value === 'dark' ? 'dark' : 'light'
}

export function normalizeSettings(input: Partial<Settings> | null | undefined): Settings {
  return {
    id: 'settings',
    theme: normalizeTheme(input?.theme),
    defaultDurationMinutes: clampDurationMinutes(
      typeof input?.defaultDurationMinutes === 'number'
        ? input.defaultDurationMinutes
        : DEFAULT_SETTINGS.defaultDurationMinutes,
    ),
    keepScreenAwake: input?.keepScreenAwake === true,
  }
}
