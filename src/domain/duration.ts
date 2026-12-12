export const DEFAULT_DURATION_MINUTES = 180
export const MIN_DURATION_MINUTES = 1
export const MAX_DURATION_MINUTES = 24 * 60

export function clampDurationMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return DEFAULT_DURATION_MINUTES
  return Math.min(MAX_DURATION_MINUTES, Math.max(MIN_DURATION_MINUTES, Math.round(minutes)))
}

export function splitMinutes(totalMinutes: number): { hours: number; minutes: number } {
  const safe = Math.min(MAX_DURATION_MINUTES, Math.max(0, Math.round(totalMinutes)))
  return {
    hours: Math.floor(safe / 60),
    minutes: safe % 60,
  }
}

export function joinMinutes(hours: number, minutes: number): number {
  const h = Number.isFinite(hours) ? Math.trunc(hours) : 0
  const m = Number.isFinite(minutes) ? Math.trunc(minutes) : 0
  return h * 60 + m
}

export function durationToMs(totalMinutes: number): number {
  return Math.max(0, Math.round(totalMinutes)) * 60 * 1000
}
