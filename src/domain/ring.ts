import type { SegmentKind } from './types'

/** One colored slice of the progress ring, measured as a fraction of the planned duration. */
export interface RingArc {
  kind: SegmentKind
  /** Where the slice starts along the ring, in [0, 1). */
  start: number
  /** How much of the ring the slice covers, in (0, 1]. */
  length: number
}

export interface RingModel {
  /**
   * Elapsed time divided by the planned duration.
   * Stays at 1 once the plan is reached: the ring does not start a second lap.
   */
  progress: number
  arcs: RingArc[]
}

export interface RingSegment {
  kind: SegmentKind
  startMs: number
  endMs: number | null
}

export interface RingInput {
  startedAt: number
  plannedDurationMs: number
  nowMs: number
  segments: readonly RingSegment[]
}

const MIN_ARC = 1e-6

/**
 * Maps study and pause intervals onto a single lap of the planned duration.
 * Time past the plan keeps `progress` at 1 and is not drawn again from the top.
 */
export function buildRing(input: RingInput): RingModel {
  const planned = input.plannedDurationMs
  if (!Number.isFinite(planned) || planned <= 0 || !Number.isFinite(input.startedAt) || !Number.isFinite(input.nowMs)) {
    return { progress: 1, arcs: [] }
  }

  const elapsed = Math.max(0, input.nowMs - input.startedAt)
  const progress = Math.min(1, elapsed / planned)
  const windowStart = input.startedAt
  const windowEnd = input.startedAt + Math.min(elapsed, planned)
  const arcs: RingArc[] = []

  const ordered = [...input.segments].sort((left, right) => left.startMs - right.startMs)
  for (const segment of ordered) {
    if (segment.kind !== 'study' && segment.kind !== 'pause') continue
    if (!Number.isFinite(segment.startMs)) continue
    const rawEnd = segment.endMs ?? input.nowMs
    if (!Number.isFinite(rawEnd)) continue

    const startMs = Math.max(segment.startMs, windowStart)
    const endMs = Math.min(rawEnd, windowEnd)
    if (endMs <= startMs) continue

    const start = (startMs - windowStart) / planned
    const length = (endMs - startMs) / planned
    if (length <= MIN_ARC || start >= 1) continue

    const previous = arcs[arcs.length - 1]
    if (previous && previous.kind === segment.kind && Math.abs((previous.start + previous.length) - start) <= MIN_ARC) {
      previous.length += length
      continue
    }
    arcs.push({
      kind: segment.kind,
      start,
      length: Math.min(length, 1 - start),
    })
  }

  if (progress === 1 && arcs.length > 0) {
    const last = arcs[arcs.length - 1]
    if (last) {
      const end = last.start + last.length
      if (end < 1 && 1 - end < 1e-4) last.length += 1 - end
    }
  }

  return { progress, arcs }
}
