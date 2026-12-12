import type { Theme } from './domain/types'

/** Kept in sync with the blocking script in index.html. */
export const THEME_STORAGE_KEY = 'timer-studio-theme'

export function themeColor(theme: Theme): string {
  return theme === 'dark' ? '#141210' : '#f4efe6'
}

export function applyTheme(theme: Theme): void {
  const root = document.documentElement
  root.classList.toggle('dark', theme === 'dark')
  root.style.colorScheme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeColor(theme))
  mirrorTheme(theme)
}

export function mirrorTheme(theme: Theme): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // Private mode can reject localStorage. IndexedDB remains the source of truth.
  }
}
