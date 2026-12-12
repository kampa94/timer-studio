import { describe, expect, it } from 'vitest'
import { countdownCaption, formatClock, formatDayLabel, formatSignedClock, scartoPhrase } from './format'

describe('format', () => {
  it('renders durations as a growing clock and signs the scarto', () => {
    expect(formatClock(0)).toBe('00:00:00')
    expect(formatClock(1_500)).toBe('00:00:01')
    expect(formatClock(3 * 3600 * 1000 + 4 * 60 * 1000 + 5 * 1000)).toBe('03:04:05')
    expect(formatClock(100 * 3600 * 1000)).toBe('100:00:00')
    expect(formatClock(-90_000)).toBe('\u221200:01:30')
    expect(formatSignedClock(90_000)).toBe('+00:01:30')
    expect(formatSignedClock(0)).toBe('00:00:00')
    expect(formatSignedClock(-1_000)).toBe('\u221200:00:01')
  })

  it('describes the scarto in Italian', () => {
    expect(scartoPhrase(15 * 60 * 1000)).toBe("Oltre l'obiettivo di 00:15:00")
    expect(scartoPhrase(-10 * 60 * 1000)).toBe('In anticipo di 00:10:00')
    expect(scartoPhrase(0)).toBe("In linea con l'obiettivo")
    expect(countdownCaption(-5_000)).toBe('Mancano 00:00:05')
    expect(countdownCaption(5_000)).toBe('Scarto +00:00:05')
  })

  it('labels today and yesterday from the local calendar', () => {
    const now = new Date(2026, 11, 12, 15, 0, 0).getTime()
    expect(formatDayLabel(now - 60_000, now)).toBe('Oggi')
    expect(formatDayLabel(new Date(2026, 11, 11, 23, 0, 0).getTime(), now)).toBe('Ieri')
  })
})
