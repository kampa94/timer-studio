import { describe, expect, it } from 'vitest'
import { buildRingSlices, ringProgress, ringSliceStrokes, type RingSlice } from './ring'
import type { Segment } from './types'

const PLAN = 10_000

function segments(parts: Array<[Segment['kind'], number, number | null]>, origin = 0): Segment[] {
  return parts.map(([kind, start, end]) => ({
    kind,
    startMs: origin + start,
    endMs: end === null ? null : origin + end,
  }))
}

function lengths(slices: RingSlice[]): number[] {
  return slices.map((slice) => slice.end - slice.start)
}

function expectSlices(actual: RingSlice[], expected: RingSlice[]): void {
  expect(actual).toHaveLength(expected.length)
  actual.forEach((slice, index) => {
    const wanted = expected[index]
    expect(slice.kind).toBe(wanted?.kind)
    expect(slice.start).toBeCloseTo(wanted?.start ?? -1)
    expect(slice.end).toBeCloseTo(wanted?.end ?? -1)
  })
}

describe('ring progress', () => {
  it('grows with elapsed time and stops at one full lap', () => {
    expect(ringProgress(0, PLAN)).toBe(0)
    expect(ringProgress(2_500, PLAN)).toBe(0.25)
    expect(ringProgress(PLAN, PLAN)).toBe(1)
    expect(ringProgress(PLAN + 8_000, PLAN)).toBe(1)
    expect(ringProgress(500, 0)).toBe(1)
    expect(ringProgress(Number.NaN, PLAN)).toBe(0)
  })
})

describe('segmented ring', () => {
  it('draws a single study arc from the start until the first pause', () => {
    const slices = buildRingSlices(
      segments([['study', 0, null]]),
      0,
      PLAN,
      2_500,
    )

    expectSlices(slices, [{ kind: 'study', start: 0, end: 0.25 }])
  })

  it('keeps study green and pause amber across several transitions', () => {
    const slices = buildRingSlices(
      segments([
        ['study', 0, 2_000],
        ['pause', 2_000, 3_500],
        ['study', 3_500, 5_000],
        ['pause', 5_000, null],
      ]),
      0,
      PLAN,
      8_000,
    )

    expectSlices(slices, [
      { kind: 'study', start: 0, end: 0.2 },
      { kind: 'pause', start: 0.2, end: 0.35 },
      { kind: 'study', start: 0.35, end: 0.5 },
      { kind: 'pause', start: 0.5, end: 0.8 },
    ])
    expect(lengths(slices).reduce((sum, length) => sum + length, 0)).toBeCloseTo(0.8)
  })

  it('merges adjacent slices of the same kind', () => {
    const slices = buildRingSlices(
      segments([
        ['study', 0, 1_000],
        ['study', 1_000, null],
      ]),
      0,
      PLAN,
      4_000,
    )

    expectSlices(slices, [{ kind: 'study', start: 0, end: 0.4 }])
  })

  it('fills the ring to 100% in overtime and does not start a second lap', () => {
    const slices = buildRingSlices(
      segments([
        ['study', 0, 4_000],
        ['pause', 4_000, 7_000],
        ['study', 7_000, null],
      ]),
      0,
      PLAN,
      25_000,
    )

    expectSlices(slices, [
      { kind: 'study', start: 0, end: 0.4 },
      { kind: 'pause', start: 0.4, end: 0.7 },
      { kind: 'study', start: 0.7, end: 1 },
    ])
    expect(slices.every((slice) => slice.end <= 1 && slice.start >= 0)).toBe(true)
    expect(lengths(slices).reduce((sum, length) => sum + length, 0)).toBeCloseTo(1)
  })

  it('clips a pause that crosses the plan and drops time that starts after it', () => {
    const slices = buildRingSlices(
      segments([
        ['study', 0, 6_000],
        ['pause', 6_000, null],
      ]),
      0,
      PLAN,
      18_000,
    )

    expectSlices(slices, [
      { kind: 'study', start: 0, end: 0.6 },
      { kind: 'pause', start: 0.6, end: 1 },
    ])
  })

  it('ignores a segment that begins only once the plan is already over', () => {
    const slices = buildRingSlices(
      segments([
        ['study', 0, PLAN],
        ['pause', PLAN, null],
      ]),
      0,
      PLAN,
      PLAN + 5_000,
    )

    expectSlices(slices, [{ kind: 'study', start: 0, end: 1 }])
  })

  it('uses the session start as the zero of the ring', () => {
    const origin = 50_000
    const slices = buildRingSlices(
      segments([
        ['study', 0, 1_000],
        ['pause', 1_000, null],
      ], origin),
      origin,
      PLAN,
      origin + 2_000,
    )

    expectSlices(slices, [
      { kind: 'study', start: 0, end: 0.1 },
      { kind: 'pause', start: 0.1, end: 0.2 },
    ])
  })

  it('shows an empty ring before any elapsed time', () => {
    expect(buildRingSlices(segments([['study', 0, null]]), 1_000, PLAN, 1_000)).toEqual([])
  })

  it('holds a full ring when the planned duration is missing', () => {
    expectSlices(buildRingSlices(segments([['pause', 0, null]]), 0, 0, 100), [
      { kind: 'pause', start: 0, end: 1 },
    ])
  })
})

describe('ring strokes', () => {
  const circumference = 2 * Math.PI * 52

  function staysOnOneLap(slices: RingSlice[]): void {
    for (const stroke of ringSliceStrokes(slices, circumference)) {
      expect(stroke.length).toBeLessThanOrEqual(circumference + 1e-6)
      expect(stroke.gap).toBeGreaterThanOrEqual(circumference - 1e-6)
      expect(stroke.dashoffset).toBeLessThanOrEqual(1e-6)
      const drawnStart = -stroke.dashoffset
      expect(drawnStart).toBeGreaterThanOrEqual(-1e-6)
      expect(drawnStart + stroke.length).toBeLessThanOrEqual(circumference + 1e-6)
    }
  }

  it('closes a full lap without wrapping the dash', () => {
    const [stroke] = ringSliceStrokes([{ kind: 'study', start: 0, end: 1 }], circumference)
    expect(stroke).toEqual({
      kind: 'study',
      length: circumference,
      gap: circumference,
      dashoffset: 0,
    })
  })

  it('keeps overtime slices on a single lap', () => {
    const slices: RingSlice[] = [
      { kind: 'study', start: 0, end: 0.4 },
      { kind: 'pause', start: 0.4, end: 0.7 },
      { kind: 'study', start: 0.7, end: 1 },
    ]
    staysOnOneLap(slices)
    const strokes = ringSliceStrokes(slices, circumference)
    expect(strokes.map((stroke) => stroke.kind)).toEqual(['study', 'pause', 'study'])
  })

  it('places a middle slice away from the start of the circle', () => {
    const [stroke] = ringSliceStrokes([{ kind: 'pause', start: 0.25, end: 0.5 }], circumference)
    expect(-stroke.dashoffset).toBeGreaterThan(0)
    expect(-stroke.dashoffset).toBeLessThan(circumference * 0.25)
    staysOnOneLap([{ kind: 'pause', start: 0.25, end: 0.5 }])
  })
})
