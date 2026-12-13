import { describe, expect, it } from 'vitest'
import { normalizeSettings } from './settings'

describe('normalizeSettings', () => {
  it('keeps the screen awake only when the stored flag is exactly true', () => {
    expect(normalizeSettings(null).keepScreenAwake).toBe(false)
    expect(normalizeSettings({}).keepScreenAwake).toBe(false)
    expect(normalizeSettings({ keepScreenAwake: true }).keepScreenAwake).toBe(true)
    expect(normalizeSettings({ keepScreenAwake: false }).keepScreenAwake).toBe(false)
    expect(normalizeSettings({ keepScreenAwake: 1 as unknown as boolean }).keepScreenAwake).toBe(false)
  })

  it('keeps a duration already stored on the device, including the previous three-hour default', () => {
    expect(normalizeSettings({ defaultDurationMinutes: 180 }).defaultDurationMinutes).toBe(180)
    expect(normalizeSettings({ defaultDurationMinutes: 45 }).defaultDurationMinutes).toBe(45)
    expect(normalizeSettings(undefined).defaultDurationMinutes).toBe(90)
  })

  it('still reads theme and duration from records saved before the wake lock setting existed', () => {
    const settings = normalizeSettings({ theme: 'dark', defaultDurationMinutes: 25 })
    expect(settings).toEqual({
      id: 'settings',
      theme: 'dark',
      defaultDurationMinutes: 25,
      keepScreenAwake: false,
      presenceCheckEnabled: false,
      presenceCheckIntervalMinutes: 30,
    })
  })

  it('keeps the presence check off for records saved before it existed, and clamps a custom interval', () => {
    expect(normalizeSettings(null).presenceCheckEnabled).toBe(false)
    expect(normalizeSettings({}).presenceCheckIntervalMinutes).toBe(30)
    expect(normalizeSettings({ presenceCheckEnabled: true }).presenceCheckEnabled).toBe(true)
    expect(normalizeSettings({ presenceCheckEnabled: false }).presenceCheckEnabled).toBe(false)
    expect(normalizeSettings({ presenceCheckEnabled: 1 as unknown as boolean }).presenceCheckEnabled).toBe(false)
    expect(normalizeSettings({ presenceCheckIntervalMinutes: 45 }).presenceCheckIntervalMinutes).toBe(45)
    expect(normalizeSettings({ presenceCheckIntervalMinutes: 0 }).presenceCheckIntervalMinutes).toBe(1)
    expect(normalizeSettings({ presenceCheckIntervalMinutes: 999 }).presenceCheckIntervalMinutes).toBe(240)
    expect(normalizeSettings({ presenceCheckIntervalMinutes: 12.6 }).presenceCheckIntervalMinutes).toBe(13)
    expect(normalizeSettings({ presenceCheckIntervalMinutes: Number.NaN }).presenceCheckIntervalMinutes).toBe(30)
  })
})
