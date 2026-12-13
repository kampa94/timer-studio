import { describe, expect, it } from 'vitest'
import { surfaceColor, themeColor } from './theme'

describe('themeColor', () => {
  it('matches the page background so the browser status bar follows the active theme', () => {
    expect(themeColor('light')).toBe('#f4efe6')
    expect(themeColor('dark')).toBe('#141210')
  })

  it('tints the status bar green while studying and orange while paused', () => {
    expect(surfaceColor('light', 'idle')).toBe('#f4efe6')
    expect(surfaceColor('dark', 'idle')).toBe('#141210')
    expect(surfaceColor('light', 'study')).toBe('#d4edcc')
    expect(surfaceColor('dark', 'study')).toBe('#173528')
    expect(surfaceColor('light', 'pause')).toBe('#f7d4a6')
    expect(surfaceColor('dark', 'pause')).toBe('#3a2416')
  })
})
