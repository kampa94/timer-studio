import { describe, expect, it } from 'vitest'
import { shouldRingBell } from './bell'

describe('shouldRingBell', () => {
  it('rings at the exact planned instant and after it', () => {
    expect(shouldRingBell({ totalMs: 1_000, plannedDurationMs: 1_000, bellPlayed: false })).toBe(true)
    expect(shouldRingBell({ totalMs: 1_001, plannedDurationMs: 1_000, bellPlayed: false })).toBe(true)
  })

  it('stays quiet before the plan and after it has already rung', () => {
    expect(shouldRingBell({ totalMs: 999, plannedDurationMs: 1_000, bellPlayed: false })).toBe(false)
    expect(shouldRingBell({ totalMs: 5_000, plannedDurationMs: 1_000, bellPlayed: true })).toBe(false)
  })

  it('ignores non-finite values', () => {
    expect(shouldRingBell({ totalMs: Number.NaN, plannedDurationMs: 1_000, bellPlayed: false })).toBe(false)
    expect(shouldRingBell({ totalMs: 1_000, plannedDurationMs: Number.POSITIVE_INFINITY, bellPlayed: false })).toBe(false)
  })
})
