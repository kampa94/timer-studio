import type { SavedSession } from './types'

const MINUS = '\u2212'

export function formatClock(ms: number): string {
  const sign = ms < 0 ? MINUS : ''
  const totalSeconds = Math.floor(Math.abs(ms) / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return `${sign}${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
}

export function formatSignedClock(ms: number): string {
  if (ms > 0) return `+${formatClock(ms)}`
  return formatClock(ms)
}

export function scartoPhrase(deltaMs: number): string {
  if (deltaMs > 0) return `Oltre l'obiettivo di ${formatClock(deltaMs)}`
  if (deltaMs < 0) return `In anticipo di ${formatClock(Math.abs(deltaMs))}`
  return "In linea con l'obiettivo"
}

export function countdownCaption(deltaMs: number): string {
  if (deltaMs < 0) return `Mancano ${formatClock(Math.abs(deltaMs))}`
  if (deltaMs > 0) return `Scarto ${formatSignedClock(deltaMs)}`
  return 'Obiettivo raggiunto'
}

export function displaySubject(subject: string): string {
  const trimmed = subject.trim()
  return trimmed.length > 0 ? trimmed : 'Senza materia'
}

export function formatDateTime(ms: number, timeZone?: string): string {
  return new Intl.DateTimeFormat('it-IT', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }).format(ms)
}

export function formatTime(ms: number, timeZone?: string): string {
  return new Intl.DateTimeFormat('it-IT', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }).format(ms)
}

export function formatDayLabel(ms: number, nowMs: number): string {
  const diff = startOfLocalDay(nowMs) - startOfLocalDay(ms)
  if (diff === 0) return 'Oggi'
  if (diff === 86_400_000) return 'Ieri'
  return new Intl.DateTimeFormat('it-IT', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(ms)
}

export function groupSessionsByDay(
  sessions: readonly SavedSession[],
  nowMs: number,
): { label: string; items: SavedSession[] }[] {
  const groups: { label: string; items: SavedSession[] }[] = []
  for (const session of sessions) {
    const label = formatDayLabel(session.endedAt, nowMs)
    const last = groups[groups.length - 1]
    if (last && last.label === label) last.items.push(session)
    else groups.push({ label, items: [session] })
  }
  return groups
}

export function sessionCountLabel(count: number): string {
  if (count === 1) return '1 sessione'
  return `${count} sessioni`
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function startOfLocalDay(ms: number): number {
  const date = new Date(ms)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}
