import { clampDurationMinutes } from './duration'
import {
  DEFAULT_SETTINGS,
  PRESENCE_INTERVAL_DEFAULT_MINUTES,
  PRESENCE_INTERVAL_MAX_MINUTES,
  PRESENCE_INTERVAL_MIN_MINUTES,
  type Settings,
  type Theme,
} from './types'

export function normalizeTheme(value: unknown): Theme {
  return value === 'dark' ? 'dark' : 'light'
}

export function clampPresenceIntervalMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return PRESENCE_INTERVAL_DEFAULT_MINUTES
  return Math.min(
    PRESENCE_INTERVAL_MAX_MINUTES,
    Math.max(PRESENCE_INTERVAL_MIN_MINUTES, Math.round(minutes)),
  )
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
    presenceCheckEnabled: input?.presenceCheckEnabled === true,
    presenceCheckIntervalMinutes: clampPresenceIntervalMinutes(
      typeof input?.presenceCheckIntervalMinutes === 'number'
        ? input.presenceCheckIntervalMinutes
        : DEFAULT_SETTINGS.presenceCheckIntervalMinutes,
    ),
  }
}
