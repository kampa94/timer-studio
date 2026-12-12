import { describe, expect, it } from 'vitest'
import { themeColor } from './theme'

describe('themeColor', () => {
  it('matches the page background so the browser status bar follows the active theme', () => {
    expect(themeColor('light')).toBe('#f4efe6')
    expect(themeColor('dark')).toBe('#141210')
  })
})
