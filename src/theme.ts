import type { SessionPhase, Theme } from './domain/types'

/** Kept in sync with the blocking script in index.html and the phase backgrounds in style.css. */
export const THEME_STORAGE_KEY = 'timer-studio-theme'

/**
 * Page background for the status bar. Idle stays the neutral paper color.
 * Study and pause match the soft tints in `style.css` (`html[data-phase]`).
 */
export const SURFACE_COLORS: Record<Theme, Record<SessionPhase, string>> = {
  light: {
    idle: '#f4efe6',
    study: '#d4edcc',
    pause: '#f7d4a6',
  },
  dark: {
    idle: '#141210',
    study: '#173528',
    pause: '#3a2416',
  },
}

export function surfaceColor(theme: Theme, phase: SessionPhase): string {
  return SURFACE_COLORS[theme][phase]
}

export function themeColor(theme: Theme): string {
  return surfaceColor(theme, 'idle')
}

let surfacePhase: SessionPhase = 'idle'

export function applySurface(theme: Theme, phase: SessionPhase): void {
  surfacePhase = phase
  const root = document.documentElement
  root.classList.toggle('dark', theme === 'dark')
  root.dataset.phase = phase
  root.style.colorScheme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', surfaceColor(theme, phase))
  mirrorTheme(theme)
}

export function applyTheme(theme: Theme): void {
  applySurface(theme, surfacePhase)
}

export function mirrorTheme(theme: Theme): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // Private mode can reject localStorage. IndexedDB remains the source of truth.
  }
}
