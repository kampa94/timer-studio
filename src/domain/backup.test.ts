import { describe, expect, it } from 'vitest'
import {
  INVALID_BACKUP_MESSAGE,
  UNSUPPORTED_BACKUP_MESSAGE,
  csvBackupFilename,
  describeImportResult,
  jsonBackupFilename,
  parseBackup,
  planSessionImport,
  serializeBackup,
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

describe('JSON backup', () => {
  it('writes a versioned file and names it with the local date', () => {
    const exportedAt = new Date('2026-12-12T18:13:00.000Z')
    const saved = session({ id: 's-1', notes: 'Verbi', bellRang: true })
    const json = serializeBackup([saved], exportedAt)

    expect(jsonBackupFilename(new Date(2026, 11, 12, 9, 30))).toBe('timer-studio-backup-2026-12-12.json')
    expect(json.endsWith('\n')).toBe(true)
    expect(json).toContain('\n  "version": 1')
    expect(json).toContain('\n  "app": "timer-studio"')
    expect(json).toContain('"exportedAt": "2026-12-12T18:13:00.000Z"')

    const parsed = parseBackup(json)
    expect(parsed).toEqual({ ok: true, sessions: [saved] })
  })

  it('rejects an invalid file and an unsupported version', () => {
    expect(parseBackup('')).toEqual({ ok: false, message: INVALID_BACKUP_MESSAGE })
    expect(parseBackup('{')).toEqual({ ok: false, message: INVALID_BACKUP_MESSAGE })
    expect(parseBackup('null')).toEqual({ ok: false, message: INVALID_BACKUP_MESSAGE })
    expect(parseBackup('{"hello":true}')).toEqual({ ok: false, message: INVALID_BACKUP_MESSAGE })
    expect(parseBackup('{"version":"1","app":"timer-studio","sessions":[]}')).toEqual({ ok: false, message: INVALID_BACKUP_MESSAGE })
    expect(parseBackup('{"version":1,"sessions":[]}')).toEqual({ ok: false, message: INVALID_BACKUP_MESSAGE })
    expect(parseBackup('{"version":1,"app":"altro","sessions":[]}')).toEqual({ ok: false, message: INVALID_BACKUP_MESSAGE })
    expect(parseBackup('{"version":2,"app":"timer-studio","sessions":[]}')).toEqual({
      ok: false,
      message: UNSUPPORTED_BACKUP_MESSAGE,
    })
  })

  it('rejects a session with an open segment and keeps closed sessions', () => {
    const payload = {
      version: 1,
      app: 'timer-studio',
      exportedAt: '2026-12-12T18:13:00.000Z',
      sessions: [session({ id: 'open', segments: [{ kind: 'study', startMs: 0, endMs: null as unknown as number }] })],
    }
    expect(parseBackup(JSON.stringify(payload)).ok).toBe(false)

    const closed = session({ id: 'closed' })
    const valid = parseBackup(JSON.stringify({ ...payload, sessions: [closed] }))
    expect(valid).toEqual({ ok: true, sessions: [closed] })
  })

  it('trims the subject, caps notes, and strips a leading BOM', () => {
    const longSubject = `  ${'a'.repeat(SUBJECT_MAX_LENGTH + 20)}  `
    const longNotes = 'n'.repeat(NOTE_MAX_LENGTH + 40)
    const text = `\uFEFF${JSON.stringify({
      version: 1,
      app: 'timer-studio',
      exportedAt: '2026-12-12T18:13:00.000Z',
      sessions: [session({ id: '  id-1  ', subject: longSubject, notes: longNotes })],
    })}`
    const parsed = parseBackup(text)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.sessions[0]?.id).toBe('id-1')
    expect(parsed.sessions[0]?.subject).toHaveLength(SUBJECT_MAX_LENGTH)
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
    expect(body.startsWith('data,materia,durata prevista,studio effettivo,pause,scarto,note\r\n')).toBe(true)
    expect(body).toContain('12/12/2026 18:13,Senza materia,03:00:00,02:00:00,00:30:00,-00:30:00,"Ha detto ""ok"", poi\npausa"\r\n')
    expect(body).toContain('13/12/2026 08:05,Storia,01:00:00,01:05:00,00:00:00,+00:05:00,Bene\r\n')
    expect(body.indexOf('12/12/2026')).toBeLessThan(body.indexOf('13/12/2026'))
  })

  it('exports only the header when there are no sessions', () => {
    expect(serializeSessionsCsv([])).toBe('\uFEFFdata,materia,durata prevista,studio effettivo,pause,scarto,note\r\n')
  })
})
