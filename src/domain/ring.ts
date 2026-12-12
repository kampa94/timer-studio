import type { Segment, SegmentKind } from './types'

/** One colored arc on the planned-duration ring. Fractions are clamped to [0, 1]. */
export interface RingSlice {
  kind: SegmentKind
  start: number
  end: number
}

export interface RingStroke {
  kind: SegmentKind
  /** Drawn dash length, in the same units as the circumference. Never longer than one lap. */
  length: number
  /** Gap after the dash. At least one full circumference, so the dash cannot wrap into a second lap. */
  gap: number
  /** Zero or negative. Places the dash at this slice's start. */
  dashoffset: number
}

const EPSILON = 1e-6

function clamp01(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0
  if (value >= 1) return 1
  return value
}

/** Fill ratio of the ring. Stays at 1 once elapsed time reaches the planned duration. */
export function ringProgress(totalMs: number, plannedDurationMs: number): number {
  if (!Number.isFinite(plannedDurationMs) || plannedDurationMs <= 0) return 1
  if (!Number.isFinite(totalMs) || totalMs <= 0) return 0
  return Math.min(1, totalMs / plannedDurationMs)
}

/**
 * Arcs for the timer ring.
 * Time past the planned duration does not start a second lap: every slice is clipped to the plan,
 * and intervals that begin at or after the plan are omitted.
 */
export function buildRingSlices(
  segments: readonly Pick<Segment, 'kind' | 'startMs' | 'endMs'>[],
  startedAt: number,
  plannedDurationMs: number,
  nowMs: number,
): RingSlice[] {
  if (!Number.isFinite(startedAt)) return []

  if (!Number.isFinite(plannedDurationMs) || plannedDurationMs <= 0) {
    const kind = segments.find((segment) => segment.kind === 'study' || segment.kind === 'pause')?.kind ?? 'study'
    return [{ kind, start: 0, end: 1 }]
  }

  const windowEnd = startedAt + plannedDurationMs
  const ordered = [...segments].sort((left, right) => left.startMs - right.startMs)
  const slices: RingSlice[] = []

  for (const segment of ordered) {
    if (segment.kind !== 'study' && segment.kind !== 'pause') continue
    if (!Number.isFinite(segment.startMs)) continue
    const rawEnd = segment.endMs ?? nowMs
    if (!Number.isFinite(rawEnd)) continue

    const visibleStart = Math.max(segment.startMs, startedAt)
    const visibleEnd = Math.min(rawEnd, windowEnd)
    if (visibleEnd - visibleStart <= EPSILON) continue

    const start = clamp01((visibleStart - startedAt) / plannedDurationMs)
    const end = clamp01((visibleEnd - startedAt) / plannedDurationMs)
    if (end - start <= EPSILON) continue

    const previous = slices[slices.length - 1]
    if (previous && previous.kind === segment.kind && Math.abs(previous.end - start) <= EPSILON) {
      previous.end = end
    } else {
      slices.push({ kind: segment.kind, start, end })
    }
  }

  return slices
}

/**
 * Stroke geometry for one lap. A full slice becomes a closed ring.
 * Partial slices may overlap the seam by a fraction of a pixel so the joins stay solid,
 * but the dash always ends at or before the circumference.
 */
export function ringSliceStrokes(slices: readonly RingSlice[], circumference: number): RingStroke[] {
  const lap = Number.isFinite(circumference) && circumference > 0 ? circumference : 0
  const bleed = Math.min(0.75, lap * 0.004)

  return slices.map((slice) => {
    const span = slice.end - slice.start
    if (lap === 0 || span >= 1 - EPSILON) {
      return { kind: slice.kind, length: lap, gap: lap, dashoffset: 0 }
    }

    let from = slice.start * lap
    let to = slice.end * lap
    if (slice.start > EPSILON) from = Math.max(0, from - bleed)
    if (slice.end < 1 - EPSILON) to = Math.min(lap, to + bleed)
    const length = Math.max(0, Math.min(lap, to - from))
    return {
      kind: slice.kind,
      length,
      gap: Math.max(lap, lap - length),
      dashoffset: -from,
    }
  })
}
