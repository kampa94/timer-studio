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
    })
  })
})
