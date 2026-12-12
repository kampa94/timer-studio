import { NOTE_MAX_LENGTH } from './types'

export function normalizeNotes(notes: string): string {
  return notes.slice(0, NOTE_MAX_LENGTH)
}
