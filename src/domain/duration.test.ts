import { describe, expect, it } from 'vitest'
import { clampDurationMinutes, durationToMs, joinMinutes, splitMinutes } from './duration'
import { normalizeNotes } from './notes'
import { normalizeSettings } from './settings'

describe('duration and settings', () => {
  it('clamps the default duration and splits hours from minutes', () => {
    expect(clampDurationMinutes(90)).toBe(90)
    expect(clampDurationMinutes(180)).toBe(180)
    expect(clampDurationMinutes(0)).toBe(1)
    expect(clampDurationMinutes(24 * 60 + 40)).toBe(24 * 60)
    expect(clampDurationMinutes(Number.NaN)).toBe(90)
    expect(splitMinutes(90)).toEqual({ hours: 1, minutes: 30 })
    expect(joinMinutes(3, 15)).toBe(195)
    expect(durationToMs(2)).toBe(120_000)
  })

  it('normalizes stored settings and short notes', () => {
    expect(normalizeSettings(undefined)).toEqual({
      id: 'settings',
      theme: 'light',
      defaultDurationMinutes: 90,
      keepScreenAwake: false,
      presenceCheckEnabled: false,
      presenceCheckIntervalMinutes: 30,
    })
    expect(normalizeSettings({ id: 'settings', theme: 'dark', defaultDurationMinutes: 0 })).toEqual({
      id: 'settings',
      theme: 'dark',
      defaultDurationMinutes: 1,
      keepScreenAwake: false,
      presenceCheckEnabled: false,
      presenceCheckIntervalMinutes: 30,
    })
    expect(normalizeNotes('a'.repeat(600))).toHaveLength(500)
  })
})