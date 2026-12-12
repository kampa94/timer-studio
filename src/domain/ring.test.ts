import { describe, expect, it } from 'vitest'
import { buildRing, type RingSegment } from './ring'

const MINUTE = 60_000

function ring(partial: {
  startedAt?: number
  plannedDurationMs: number
  nowMs: number
  segments: readonly RingSegment[]
}) {
  return buildRing({
    startedAt: partial.startedAt ?? 0,
    plannedDurationMs: partial.plannedDurationMs,
    nowMs: partial.nowMs,
    segments: partial.segments,
  })
}

describe('segmented progress ring', () => {
  it('draws nothing at the start instant', () => {
    const model = ring({
      startedAt: 5_000,
      plannedDurationMs: 60 * MINUTE,
      nowMs: 5_000,
      segments: [{ kind: 'study', startMs: 5_000, endMs: null }],
    })

    expect(model.progress).toBe(0)
    expect(model.arcs).toEqual([])
  })

  it('fills a study stretch in proportion to the planned duration', () => {
    const model = ring({
      plannedDurationMs: 100_000,
      nowMs: 25_000,
      segments: [{ kind: 'study', startMs: 0, endMs: null }],
    })

    expect(model.progress).toBeCloseTo(0.25)
    expect(model.arcs).toHaveLength(1)
    expect(model.arcs[0]).toMatchObject({ kind: 'study', start: 0 })
    expect(model.arcs[0]?.length).toBeCloseTo(0.25)
  })

  it('keeps each study and pause interval in its own color, in order', () => {
    const startedAt = 10_000
    const model = ring({
      startedAt,
      plannedDurationMs: 100_000,
      nowMs: startedAt + 80_000,
      segments: [
        { kind: 'study', startMs: startedAt, endMs: startedAt + 30_000 },
        { kind: 'pause', startMs: startedAt + 30_000, endMs: startedAt + 50_000 },
        { kind: 'study', startMs: startedAt + 50_000, endMs: null },
      ],
    })

    expect(model.progress).toBeCloseTo(0.8)
    expect(model.arcs.map((arc) => arc.kind)).toEqual(['study', 'pause', 'study'])
    expect(model.arcs[0]?.start).toBeCloseTo(0)
    expect(model.arcs[0]?.length).toBeCloseTo(0.3)
    expect(model.arcs[1]?.start).toBeCloseTo(0.3)
    expect(model.arcs[1]?.length).toBeCloseTo(0.2)
    expect(model.arcs[2]?.start).toBeCloseTo(0.5)
    expect(model.arcs[2]?.length).toBeCloseTo(0.3)

    const covered = model.arcs.reduce((sum, arc) => sum + arc.length, 0)
    expect(covered).toBeCloseTo(model.progress)
  })

  it('follows several alternations without gaps or overlap', () => {
    const planned = 10 * MINUTE
    const model = ring({
      plannedDurationMs: planned,
      nowMs: 8 * MINUTE,
      segments: [
        { kind: 'study', startMs: 0, endMs: 2 * MINUTE },
        { kind: 'pause', startMs: 2 * MINUTE, endMs: 3 * MINUTE },
        { kind: 'study', startMs: 3 * MINUTE, endMs: 6 * MINUTE },
        { kind: 'pause', startMs: 6 * MINUTE, endMs: 7 * MINUTE },
        { kind: 'study', startMs: 7 * MINUTE, endMs: null },
      ],
    })

    expect(model.progress).toBeCloseTo(0.8)
    expect(model.arcs.map((arc) => [arc.kind, arc.start, arc.length])).toEqual([
      ['study', 0, 0.2],
      ['pause', 0.2, 0.1],
      ['study', 0.3, 0.3],
      ['pause', 0.6, 0.1],
      ['study', 0.7, 0.1],
    ])
    for (let index = 1; index < model.arcs.length; index += 1) {
      const previous = model.arcs[index - 1]
      const current = model.arcs[index]
      expect(current && previous && current.start).toBeCloseTo((previous?.start ?? 0) + (previous?.length ?? 0))
    }
  })

  it('stays full at 100% in overtime and does not draw a second lap', () => {
    const planned = 60_000
    const model = ring({
      plannedDurationMs: planned,
      nowMs: 95_000,
      segments: [
        { kind: 'study', startMs: 0, endMs: 40_000 },
        { kind: 'pause', startMs: 40_000, endMs: 70_000 },
        { kind: 'study', startMs: 70_000, endMs: null },
      ],
    })

    expect(model.progress).toBe(1)
    expect(model.arcs.map((arc) => arc.kind)).toEqual(['study', 'pause'])
    expect(model.arcs[0]?.length).toBeCloseTo(40_000 / planned)
    expect(model.arcs[1]?.start).toBeCloseTo(40_000 / planned)
    expect(model.arcs[1]?.length).toBeCloseTo(20_000 / planned)

    const covered = model.arcs.reduce((sum, arc) => sum + arc.length, 0)
    expect(covered).toBeCloseTo(1)
    expect(model.arcs.every((arc) => arc.start >= 0 && arc.start + arc.length <= 1 + 1e-9)).toBe(true)
    expect(model.arcs.filter((arc) => arc.kind === 'study')).toHaveLength(1)
  })

  it('clips an open segment at the plan instead of wrapping', () => {
    const planned = 30 * MINUTE
    const model = ring({
      plannedDurationMs: planned,
      nowMs: 75 * MINUTE,
      segments: [{ kind: 'study', startMs: 0, endMs: null }],
    })

    expect(model.progress).toBe(1)
    expect(model.arcs).toHaveLength(1)
    expect(model.arcs[0]).toMatchObject({ kind: 'study', start: 0 })
    expect(model.arcs[0]?.length).toBeCloseTo(1)
  })

  it('ignores a segment that starts only after the planned duration', () => {
    const planned = 10_000
    const model = ring({
      plannedDurationMs: planned,
      nowMs: 25_000,
      segments: [
        { kind: 'study', startMs: 0, endMs: 10_000 },
        { kind: 'pause', startMs: 10_000, endMs: null },
      ],
    })

    expect(model.progress).toBe(1)
    expect(model.arcs.map((arc) => arc.kind)).toEqual(['study'])
    expect(model.arcs[0]?.length).toBeCloseTo(1)
  })

  it('returns a full, empty ring when the plan is missing', () => {
    expect(ring({
      plannedDurationMs: 0,
      nowMs: 1_000,
      segments: [{ kind: 'study', startMs: 0, endMs: null }],
    })).toEqual({ progress: 1, arcs: [] })
  })
})
