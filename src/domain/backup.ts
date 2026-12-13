import { displaySubject } from './format'
import { normalizeNotes } from './notes'
import { SUBJECT_MAX_LENGTH, type ClosedSegment, type SavedSession, type SegmentKind } from './types'

export const INVALID_CSV_MESSAGE = 'File non valido. Scegli un CSV esportato da Timer Studio.'

/**
 * The columns through `note` are the readable sheet: Italian headers, clocks, and the
 * subject as shown in the app. The columns after `note` rebuild a session without
 * losing the id, the stored subject, millisecond timestamps, or the segments.
 */
export const CSV_HEADERS = [
  'data',
  'materia',
  'durata prevista',
  'studio effettivo',
  'pause',
  'scarto',
  'note',
  'id',
  'soggetto',
  'inizio',
  'fine',
  'tempo totale',
  'tempo totale ms',
  'durata prevista ms',
  'studio effettivo ms',
  'pause ms',
  'scarto ms',
  'segmenti',
  'campanella',
] as const

type CsvHeader = (typeof CSV_HEADERS)[number]
type CsvDelimiter = ',' | ';'

export type CsvParseResult =
  | { ok: true; sessions: SavedSession[] }
  | { ok: false; message: string }

export interface SessionImportPlan {
  toInsert: SavedSession[]
  imported: number
  skipped: number
}

const REQUIRED_HEADERS = new Set<string>(CSV_HEADERS)

export function csvBackupFilename(date: Date): string {
  return `timer-studio-sessioni-${formatBackupDate(date)}.csv`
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
    ...rows.map((session) => sessionCells(session, timeZone).map((value) => csvEscape(value, ',')).join(',')),
  ]
  return `\uFEFF${lines.join('\r\n')}\r\n`
}

export function parseSessionsCsv(text: string): CsvParseResult {
  const source = text.replace(/^\uFEFF/, '')
  if (source.trim() === '') return { ok: false, message: INVALID_CSV_MESSAGE }
  const table = chooseTable(source)
  if (!table) return { ok: false, message: INVALID_CSV_MESSAGE }
  return sessionsFromTable(table)
}

function chooseTable(source: string): string[][] | null {
  const comma = parseRecords(source, ',')
  if (comma && headerIndex(comma[0] ?? [])) return comma
  const semicolon = parseRecords(source, ';')
  if (semicolon && headerIndex(semicolon[0] ?? [])) return semicolon
  return null
}

function sessionsFromTable(table: string[][]): CsvParseResult {
  const index = headerIndex(table[0] ?? [])
  if (!index) return { ok: false, message: INVALID_CSV_MESSAGE }
  const width = table[0]?.length ?? 0
  const sessions: SavedSession[] = []
  for (let record = 1; record < table.length; record += 1) {
    const row = table[record] ?? []
    if (isBlank(row)) continue
    if (row.length !== width) return { ok: false, message: invalidRow(record + 1) }
    const session = sessionFromRow(row, index)
    if (!session) return { ok: false, message: invalidRow(record + 1) }
    sessions.push(session)
  }
  return { ok: true, sessions }
}

function sessionFromRow(row: string[], index: Map<string, number>): SavedSession | null {
  const id = cell(row, index, 'id').trim()
  if (!id) return null
  const subject = cell(row, index, 'soggetto').trim().slice(0, SUBJECT_MAX_LENGTH)
  const startedAt = parseInteger(cell(row, index, 'inizio'))
  const endedAt = parseInteger(cell(row, index, 'fine'))
  const totalMs = parseNonNegative(cell(row, index, 'tempo totale ms'))
  const plannedDurationMs = parseNonNegative(cell(row, index, 'durata prevista ms'))
  const studyMs = parseNonNegative(cell(row, index, 'studio effettivo ms'))
  const pauseMs = parseNonNegative(cell(row, index, 'pause ms'))
  const deltaMs = parseInteger(cell(row, index, 'scarto ms'))
  const segments = parseSegments(cell(row, index, 'segmenti'))
  const bellRang = parseBell(cell(row, index, 'campanella'))
  if (
    startedAt === null
    || endedAt === null
    || totalMs === null
    || plannedDurationMs === null
    || studyMs === null
    || pauseMs === null
    || deltaMs === null
    || !segments
    || bellRang === null
  ) {
    return null
  }
  return {
    id,
    subject,
    plannedDurationMs,
    startedAt,
    endedAt,
    segments,
    studyMs,
    pauseMs,
    totalMs,
    deltaMs,
    notes: normalizeNotes(cell(row, index, 'note')),
    bellRang,
  }
}

function sessionCells(session: SavedSession, timeZone?: string): string[] {
  const values: Record<CsvHeader, string> = {
    data: formatCsvDate(session.endedAt, timeZone),
    materia: displaySubject(session.subject),
    'durata prevista': formatCsvClock(session.plannedDurationMs),
    'studio effettivo': formatCsvClock(session.studyMs),
    pause: formatCsvClock(session.pauseMs),
    scarto: formatCsvSignedClock(session.deltaMs),
    note: session.notes,
    id: session.id,
    soggetto: session.subject,
    inizio: String(session.startedAt),
    fine: String(session.endedAt),
    'tempo totale': formatCsvClock(session.totalMs),
    'tempo totale ms': String(session.totalMs),
    'durata prevista ms': String(session.plannedDurationMs),
    'studio effettivo ms': String(session.studyMs),
    'pause ms': String(session.pauseMs),
    'scarto ms': String(session.deltaMs),
    segmenti: JSON.stringify(session.segments.map((segment) => ({
      kind: segment.kind,
      startMs: segment.startMs,
      endMs: segment.endMs,
    }))),
    campanella: session.bellRang ? 'sì' : 'no',
  }
  return CSV_HEADERS.map((header) => values[header])
}

function headerIndex(cells: string[]): Map<string, number> | null {
  if (cells.length === 0) return null
  const names = cells.map((value) => value.trim())
  if (names.some((name) => name === '')) return null
  if (new Set(names).size !== names.length) return null
  for (const header of REQUIRED_HEADERS) {
    if (!names.includes(header)) return null
  }
  return new Map(names.map((name, position) => [name, position]))
}

function cell(row: string[], index: Map<string, number>, name: CsvHeader): string {
  const position = index.get(name)
  return position === undefined ? '' : row[position] ?? ''
}

function invalidRow(recordNumber: number): string {
  return `File non valido. La riga ${recordNumber} non è una sessione di Timer Studio.`
}

function isBlank(row: string[]): boolean {
  return row.every((value) => value.trim() === '')
}

function parseRecords(source: string, delimiter: CsvDelimiter): string[][] | null {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index]
    if (inQuotes) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          field += '"'
          index += 1
          continue
        }
        inQuotes = false
        continue
      }
      field += char ?? ''
      continue
    }
    if (char === '"') {
      if (field !== '') return null
      inQuotes = true
      continue
    }
    if (char === delimiter) {
      row.push(field)
      field = ''
      continue
    }
    if (char === '\r' || char === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
      if (char === '\r' && source[index + 1] === '\n') index += 1
      continue
    }
    field += char ?? ''
  }
  if (inQuotes) return null
  if (field !== '' || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

function parseSegments(value: string): ClosedSegment[] | null {
  let data: unknown
  try {
    data = JSON.parse(value.trim())
  } catch {
    return null
  }
  if (!Array.isArray(data)) return null
  const segments: ClosedSegment[] = []
  for (const item of data) {
    const segment = normalizeSegment(item)
    if (!segment) return null
    segments.push(segment)
  }
  return segments
}

function normalizeSegment(value: unknown): ClosedSegment | null {
  if (!isRecord(value) || !isSegmentKind(value.kind)) return null
  if (!isSafeInteger(value.startMs) || !isSafeInteger(value.endMs)) return null
  return { kind: value.kind, startMs: value.startMs, endMs: value.endMs }
}

function isSafeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value)
}

function parseBell(value: string): boolean | null {
  const trimmed = value.trim()
  if (trimmed === 'sì') return true
  if (trimmed === 'no') return false
  return null
}

function parseNonNegative(value: string): number | null {
  const parsed = parseInteger(value)
  if (parsed === null || parsed < 0) return null
  return parsed
}

function parseInteger(value: string): number | null {
  const trimmed = value.trim()
  if (!/^(0|-?[1-9]\d*)$/.test(trimmed)) return null
  const parsed = Number(trimmed)
  return Number.isSafeInteger(parsed) ? parsed : null
}

function isSegmentKind(value: unknown): value is SegmentKind {
  return value === 'study' || value === 'pause'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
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

function csvEscape(value: string, delimiter: CsvDelimiter): string {
  if (value.includes(delimiter) || /["\r\n]/.test(value)) return `"${value.replaceAll('"', '""')}"`
  return value
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}
