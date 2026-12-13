import { describe, expect, it } from 'vitest'
import {
  CSV_HEADERS,
  INVALID_CSV_MESSAGE,
  csvBackupFilename,
  describeImportResult,
  parseSessionsCsv,
  planSessionImport,
  serializeSessionsCsv,
} from './backup'
import { NOTE_MAX_LENGTH, SUBJECT_MAX_LENGTH, type SavedSession } from './types'

function session(overrides: Partial<SavedSession> & Pick<SavedSession, 'id'>): SavedSession {
  return {
    subject: 'Latino',
    plannedDurationMs: 3 * 3_600_000,
    startedAt: Date.UTC(2026, 11, 12, 15, 0),
    endedAt: Date.UTC(2026, 11, 12, 18, 13),
    segments: [{ kind: 'study', startMs: Date.UTC(2026, 11, 12, 15, 0), endMs: Date.UTC(2026, 11, 12, 18, 13) }],
    studyMs: 2 * 3_600_000,
    pauseMs: 30 * 60_000,
    totalMs: 2 * 3_600_000 + 30 * 60_000,
    deltaMs: -30 * 60_000,
    notes: '',
    bellRang: false,
    ...overrides,
  }
}

function quote(value: string, delimiter: ',' | ';'): string {
  if (value.includes(delimiter) || /["\r\n]/.test(value)) return `"${value.replaceAll('"', '""')}"`
  return value
}

function encode(rows: Record<string, string>[], delimiter: ',' | ';' = ','): string {
  const lines = [
    CSV_HEADERS.join(delimiter),
    ...rows.map((row) => CSV_HEADERS.map((header) => quote(row[header] ?? '', delimiter)).join(delimiter)),
  ]
  return `${lines.join('\r\n')}\r\n`
}

function fields(saved: SavedSession, overrides: Partial<Record<(typeof CSV_HEADERS)[number], string>> = {}): Record<string, string> {
  return {
    data: '12/12/2026 18:13',
    materia: saved.subject.trim() || 'Senza materia',
    'durata prevista': '03:00:00',
    'studio effettivo': '02:00:00',
    pause: '00:30:00',
    scarto: '-00:30:00',
    note: saved.notes,
    id: saved.id,
    soggetto: saved.subject,
    inizio: String(saved.startedAt),
    fine: String(saved.endedAt),
    'tempo totale': '02:30:00',
    'tempo totale ms': String(saved.totalMs),
    'durata prevista ms': String(saved.plannedDurationMs),
    'studio effettivo ms': String(saved.studyMs),
    'pause ms': String(saved.pauseMs),
    'scarto ms': String(saved.deltaMs),
    segmenti: JSON.stringify(saved.segments),
    campanella: saved.bellRang ? 'sì' : 'no',
    ...overrides,
  }
}

describe('CSV export', () => {
  it('writes a UTF-8 BOM, Italian headers, and durations sorted from oldest', () => {
    const older = session({
      id: 'old',
      endedAt: Date.UTC(2026, 11, 12, 18, 13),
      subject: '',
      plannedDurationMs: 3 * 3_600_000,
      studyMs: 2 * 3_600_000,
      pauseMs: 30 * 60_000,
      totalMs: 2 * 3_600_000 + 30 * 60_000,
      deltaMs: -30 * 60_000,
      notes: 'Ha detto "ok", poi\npausa',
    })
    const newer = session({
      id: 'new',
      endedAt: Date.UTC(2026, 11, 13, 8, 5),
      subject: 'Storia',
      plannedDurationMs: 60 * 60_000,
      studyMs: 65 * 60_000,
      pauseMs: 0,
      totalMs: 65 * 60_000,
      deltaMs: 5 * 60_000,
      notes: 'Bene',
    })

    const csv = serializeSessionsCsv([newer, older], 'UTC')

    expect(csvBackupFilename(new Date(2026, 11, 12))).toBe('timer-studio-sessioni-2026-12-12.csv')
    expect(csv.charCodeAt(0)).toBe(0xfeff)
    const body = csv.slice(1)
    expect(body.startsWith(`${CSV_HEADERS.join(',')}\r\n`)).toBe(true)
    expect(body).toContain('12/12/2026 18:13,Senza materia,03:00:00,02:00:00,00:30:00,-00:30:00,"Ha detto ""ok"", poi\npausa",')
    expect(body).toContain('13/12/2026 08:05,Storia,01:00:00,01:05:00,00:00:00,+00:05:00,Bene,')
    expect(body.indexOf('12/12/2026')).toBeLessThan(body.indexOf('13/12/2026'))
    expect(body).toContain(older.id)
    expect(body).toContain('"[{""kind"":""study""')
  })

  it('exports only the header when there are no sessions', () => {
    expect(serializeSessionsCsv([])).toBe(`\uFEFF${CSV_HEADERS.join(',')}\r\n`)
  })
})

describe('CSV import', () => {
  const saved = session({
    id: 's-1',
    subject: 'Latino',
    notes: 'Verbi',
    bellRang: true,
    studyMs: 2 * 3_600_000 + 1_500,
    segments: [
      { kind: 'study', startMs: Date.UTC(2026, 11, 12, 15, 0), endMs: Date.UTC(2026, 11, 12, 16, 0) },
      { kind: 'pause', startMs: Date.UTC(2026, 11, 12, 16, 0), endMs: Date.UTC(2026, 11, 12, 16, 30) },
      { kind: 'study', startMs: Date.UTC(2026, 11, 12, 16, 30) + 250, endMs: Date.UTC(2026, 11, 12, 18, 13) },
    ],
  })

  it('round-trips every session field, including quoted commas and newlines', () => {
    const withComma = session({
      id: 'comma',
      subject: 'Storia, "antica"',
      notes: 'Ha detto "ok", poi\npausa; breve',
      bellRang: true,
      startedAt: Date.UTC(2026, 11, 12, 15, 0) + 250,
      endedAt: Date.UTC(2026, 11, 12, 18, 13) + 250,
      studyMs: 1_500,
      pauseMs: 0,
      totalMs: 1_500,
      deltaMs: 1_500 - 3 * 3_600_000,
    })
    const emptySubject = session({ id: 'empty', subject: '', endedAt: Date.UTC(2026, 11, 12, 19, 0) })
    const csv = serializeSessionsCsv([withComma, saved, emptySubject], 'UTC')
    const parsed = parseSessionsCsv(csv)

    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.sessions).toEqual([withComma, saved, emptySubject].sort(
      (left, right) => left.endedAt - right.endedAt || left.id.localeCompare(right.id),
    ))
  })

  it('imports the same file twice without duplicating sessions', () => {
    const csv = serializeSessionsCsv([saved, session({ id: 'other', subject: 'Fisica', endedAt: saved.endedAt + 1 })], 'UTC')
    const parsed = parseSessionsCsv(csv)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return

    const first = planSessionImport([], parsed.sessions)
    expect(first.imported).toBe(2)
    expect(first.skipped).toBe(0)
    expect(first.toInsert).toEqual(parsed.sessions)

    const second = planSessionImport(first.toInsert, parsed.sessions)
    expect(second.toInsert).toEqual([])
    expect(second.imported).toBe(0)
    expect(second.skipped).toBe(2)
    expect(describeImportResult(second.imported, second.skipped)).toBe('Nessuna sessione nuova. 2 già presenti.')
  })

  it('accepts a semicolon file with quotes, a BOM, and a blank line', () => {
    const row = fields(saved, { note: 'Ha detto "ok", poi\npausa' })
    const csv = `\uFEFF${encode([row], ';').replace('\r\n', '\r\n\r\n')}`
    const parsed = parseSessionsCsv(csv)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.sessions).toEqual([{ ...saved, notes: 'Ha detto "ok", poi\npausa' }])
  })

  it('accepts a header-only file and rejects JSON, empty text, and a broken quote', () => {
    expect(parseSessionsCsv(`\uFEFF${CSV_HEADERS.join(',')}\r\n`)).toEqual({ ok: true, sessions: [] })
    expect(parseSessionsCsv('')).toEqual({ ok: false, message: INVALID_CSV_MESSAGE })
    expect(parseSessionsCsv('{"version":1,"app":"timer-studio","sessions":[]}')).toEqual({
      ok: false,
      message: INVALID_CSV_MESSAGE,
    })
    expect(parseSessionsCsv(`${CSV_HEADERS.join(',')}\r\n"senza chiusura`)).toEqual({
      ok: false,
      message: INVALID_CSV_MESSAGE,
    })
  })

  it('rejects a missing column, a bad number, an open segment, and an unknown bell', () => {
    const row = fields(saved)
    const missing = encode([row]).replace(',campanella', '')
    expect(parseSessionsCsv(missing)).toEqual({ ok: false, message: INVALID_CSV_MESSAGE })

    expect(parseSessionsCsv(encode([fields(saved, { 'studio effettivo ms': '1.5' })]))).toEqual({
      ok: false,
      message: 'File non valido. La riga 2 non è una sessione di Timer Studio.',
    })
    expect(parseSessionsCsv(encode([fields(saved, { 'pause ms': '-1' })]))).toEqual({
      ok: false,
      message: 'File non valido. La riga 2 non è una sessione di Timer Studio.',
    })
    expect(parseSessionsCsv(encode([fields(saved, {
      segmenti: JSON.stringify([{ kind: 'study', startMs: 1, endMs: null }]),
    })]))).toEqual({
      ok: false,
      message: 'File non valido. La riga 2 non è una sessione di Timer Studio.',
    })
    expect(parseSessionsCsv(encode([fields(saved, { campanella: 'forse' })]))).toEqual({
      ok: false,
      message: 'File non valido. La riga 2 non è una sessione di Timer Studio.',
    })
    expect(parseSessionsCsv(encode([fields(saved, { id: '   ' })]))).toEqual({
      ok: false,
      message: 'File non valido. La riga 2 non è una sessione di Timer Studio.',
    })
  })

  it('trims the id and subject, caps notes, and keeps a leading BOM', () => {
    const longSubject = `  ${'a'.repeat(SUBJECT_MAX_LENGTH + 20)}  `
    const longNotes = `n${'o'.repeat(NOTE_MAX_LENGTH + 40)}`
    const parsed = parseSessionsCsv(`\uFEFF${encode([fields(saved, { id: '  id-1  ', soggetto: longSubject, note: longNotes })])}`)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.sessions[0]?.id).toBe('id-1')
    expect(parsed.sessions[0]?.subject).toHaveLength(SUBJECT_MAX_LENGTH)
    expect(parsed.sessions[0]?.subject.startsWith('a')).toBe(true)
    expect(parsed.sessions[0]?.notes).toHaveLength(NOTE_MAX_LENGTH)
  })

  it('merges by id without duplicating sessions already stored or repeated in the file', () => {
    const existing = session({ id: 'a', notes: 'già salvata' })
    const incomingA = session({ id: 'a', notes: 'non sovrascrivere' })
    const firstB = session({ id: 'b', subject: 'Storia' })
    const duplicateB = session({ id: 'b', subject: 'Geografia' })
    const fresh = session({ id: 'c', subject: 'Fisica' })

    const plan = planSessionImport([existing], [incomingA, firstB, duplicateB, fresh])

    expect(plan.imported).toBe(2)
    expect(plan.skipped).toBe(2)
    expect(plan.toInsert.map((item) => item.id)).toEqual(['b', 'c'])
    expect(plan.toInsert[0]?.subject).toBe('Storia')
    expect(plan.toInsert.some((item) => item.id === 'a')).toBe(false)
    expect(describeImportResult(plan.imported, plan.skipped)).toBe('Importate 2 sessioni. 2 già presenti, ignorate.')
  })

  it('describes empty, new, and skipped imports in Italian', () => {
    expect(describeImportResult(0, 0)).toBe('Nessuna sessione nel file.')
    expect(describeImportResult(1, 0)).toBe('Importata 1 sessione.')
    expect(describeImportResult(3, 0)).toBe('Importate 3 sessioni.')
    expect(describeImportResult(1, 1)).toBe('Importata 1 sessione. 1 già presente, ignorata.')
    expect(describeImportResult(0, 1)).toBe('Nessuna sessione nuova. 1 già presente.')
    expect(describeImportResult(0, 4)).toBe('Nessuna sessione nuova. 4 già presenti.')
  })
})
