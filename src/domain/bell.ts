export interface BellInput {
  totalMs: number
  plannedDurationMs: number
  bellPlayed: boolean
}

/**
 * The campanella depends only on total elapsed time, so a pause does not delay it.
 * `bellPlayed` keeps a reload from ringing again after the moment has already passed.
 */
export function shouldRingBell(input: BellInput): boolean {
  if (input.bellPlayed) return false
  if (!Number.isFinite(input.totalMs) || !Number.isFinite(input.plannedDurationMs)) return false
  return input.totalMs >= input.plannedDurationMs
}
