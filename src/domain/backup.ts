import { displaySubject } from './format'
import { normalizeNotes } from './notes'
import { SUBJECT_MAX_LENGTH, type ClosedSegment, type SavedSession, type SegmentKind } from './types'

export const BACKUP_VERSION = 1
export const BACKUP_APP = 'timer-studio'
export const INVALID_BACKUP_MESSAGE = 'File non valido. Scegli un backup JSON di Timer Studio.'
export const UNSUPPORTED_BACKUP_MESSAGE = 'Versione del backup non supportata.'

const CSV_HEADERS = [
  'data',
  'materia',
  'durata prevista',
  'studio effettivo',
  'pause',
  'scarto',
  'note',
] as const

export interface SessionBackup {
  version: typeof BACKUP_VERSION
  app: typeof BACKUP_APP
  exportedAt: string
  sessions: SavedSession[]
}

export type BackupParseResult =
  | { ok: true; sessions: SavedSession[] }
  | { ok: false; message: string }

export interface SessionImportPlan {
  toInsert: SavedSession[]
  imported: number
  skipped: number
}

export function jsonBackupFilename(date: Date): string {
  return `timer-studio-backup-${formatBackupDate(date)}.json`
}

export function csvBackupFilename(date: Date): string {
  return `timer-studio-sessioni-${formatBackupDate(date)}.csv`
}

export function serializeBackup(sessions: readonly SavedSession[], exportedAt: Date): string {
  const payload: SessionBackup = {
    version: BACKUP_VERSION,
    app: BACKUP_APP,
    exportedAt: exportedAt.toISOString(),
    sessions: sessions.map(toPlainSession),
  }
  return `${JSON.stringify(payload, null, 2)}\n`
}

export function parseBackup(text: string): BackupParseResult {
  let data: unknown
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, '').trim())
  } catch {
    return { ok: false, message: INVALID_BACKUP_MESSAGE }
  }
  if (!isRecord(data)) return { ok: false, message: INVALID_BACKUP_MESSAGE }
  if (typeof data.version !== 'number') return { ok: false, message: INVALID_BACKUP_MESSAGE }
  if (data.version !== BACKUP_VERSION) return { ok: false, message: UNSUPPORTED_BACKUP_MESSAGE }
  if (data.app !== BACKUP_APP || !Array.isArray(data.sessions)) {
    return { ok: false, message: INVALID_BACKUP_MESSAGE }
  }
  const sessions: SavedSession[] = []
  for (const item of data.sessions) {
    const session = normalizeImportedSession(item)
    if (!session) return { ok: false, message: INVALID_BACKUP_MESSAGE }
    sessions.push(session)
  }
  return { ok: true, sessions }
}

export function planSessionImport(
  existing: readonly { id: string }[],
  incoming: readonly SavedSession[],
): SessionImportPlan {
  const seen = new Set(existing.map((session) => session.id))
  const toInsert: SavedSession[] = []
  let skipped = 0
  for (const session of incoming) {
    if (seen.has(session.id)) {
      skipped += 1
      continue
    }
    seen.add(session.id)
    toInsert.push(session)
  }
  return { toInsert, imported: toInsert.length, skipped }
}

export function describeImportResult(imported: number, skipped: number): string {
  if (imported === 0 && skipped === 0) return 'Nessuna sessione nel file.'
  if (imported === 0) {
    return skipped === 1
      ? 'Nessuna sessione nuova. 1 già presente.'
      : `Nessuna sessione nuova. ${skipped} già presenti.`
  }
  const importedLabel = imported === 1 ? 'Importata 1 sessione.' : `Importate ${imported} sessioni.`
  if (skipped === 0) return importedLabel
  const skippedLabel = skipped === 1 ? '1 già presente, ignorata.' : `${skipped} già presenti, ignorate.`
  return `${importedLabel} ${skippedLabel}`
}

export function serializeSessionsCsv(sessions: readonly SavedSession[], timeZone?: string): string {
  const rows = [...sessions].sort((left, right) => left.endedAt - right.endedAt || left.id.localeCompare(right.id))
  const lines = [
    CSV_HEADERS.join(','),
    ...rows.map((session) => [
      formatCsvDate(session.endedAt, timeZone),
      displaySubject(session.subject),
      formatCsvClock(session.plannedDurationMs),
      formatCsvClock(session.studyMs),
      formatCsvClock(session.pauseMs),
      formatCsvSignedClock(session.deltaMs),
      session.notes,
    ].map(csvEscape).join(',')),
  ]
  return `\uFEFF${lines.join('\r\n')}\r\n`
}

function formatBackupDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatCsvDate(ms: number, timeZone?: string): string {
  const parts = new Intl.DateTimeFormat('it-IT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  }).formatToParts(ms)
  const pick = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? ''
  return `${pick('day')}/${pick('month')}/${pick('year')} ${pick('hour')}:${pick('minute')}`
}

function formatCsvClock(ms: number): string {
  const sign = ms < 0 ? '-' : ''
  const totalSeconds = Math.floor(Math.abs(ms) / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return `${sign}${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
}

function formatCsvSignedClock(ms: number): string {
  if (ms > 0) return `+${formatCsvClock(ms)}`
  return formatCsvClock(ms)
}

function csvEscape(value: string): string {
  if (/[",\r\n]/.test(value)) return `"${value.replaceAll('"', '""')}"`
  return value
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function toPlainSession(session: SavedSession): SavedSession {
  return {
    id: session.id,
    subject: session.subject,
    plannedDurationMs: session.plannedDurationMs,
    startedAt: session.startedAt,
    endedAt: session.endedAt,
    segments: session.segments.map((segment) => ({
      kind: segment.kind,
      startMs: segment.startMs,
      endMs: segment.endMs,
    })),
    studyMs: session.studyMs,
    pauseMs: session.pauseMs,
    totalMs: session.totalMs,
    deltaMs: session.deltaMs,
    notes: session.notes,
    bellRang: session.bellRang,
  }
}

function normalizeImportedSession(value: unknown): SavedSession | null {
  if (!isRecord(value)) return null
  const id = typeof value.id === 'string' ? value.id.trim() : ''
  if (!id || typeof value.subject !== 'string' || typeof value.notes !== 'string' || typeof value.bellRang !== 'boolean') {
    return null
  }
  if (!nonNegative(value.plannedDurationMs) || !nonNegative(value.studyMs) || !nonNegative(value.pauseMs) || !nonNegative(value.totalMs)) {
    return null
  }
  if (!finiteNumber(value.startedAt) || !finiteNumber(value.endedAt) || !finiteNumber(value.deltaMs)) return null
  if (!Array.isArray(value.segments)) return null
  const segments: ClosedSegment[] = []
  for (const segment of value.segments) {
    const closed = normalizeSegment(segment)
    if (!closed) return null
    segments.push(closed)
  }
  return {
    id,
    subject: value.subject.trim().slice(0, SUBJECT_MAX_LENGTH),
    plannedDurationMs: value.plannedDurationMs,
    startedAt: value.startedAt,
    endedAt: value.endedAt,
    segments,
    studyMs: value.studyMs,
    pauseMs: value.pauseMs,
    totalMs: value.totalMs,
    deltaMs: value.deltaMs,
    notes: normalizeNotes(value.notes),
    bellRang: value.bellRang,
  }
}

function normalizeSegment(value: unknown): ClosedSegment | null {
  if (!isRecord(value)) return null
  if (!isSegmentKind(value.kind) || !finiteNumber(value.startMs) || !finiteNumber(value.endMs)) return null
  return { kind: value.kind, startMs: value.startMs, endMs: value.endMs }
}

function isSegmentKind(value: unknown): value is SegmentKind {
  return value === 'study' || value === 'pause'
}

function finiteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function nonNegative(value: unknown): value is number {
  return finiteNumber(value) && value >= 0
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
