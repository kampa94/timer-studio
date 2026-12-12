import { computed, ref } from 'vue'
import { listSubjects } from '../domain/dashboard'
import { normalizeNotes } from '../domain/notes'
import { applySessionDeletion } from '../domain/sessionUndo'
import type { SavedSession } from '../domain/types'
import { sessionRepository } from '../storage'
import { reportError } from './appError'
import { STORAGE_ERROR } from './messages'

const sessions = ref<SavedSession[]>([])
const loaded = ref(false)
let refreshToken = 0

export function useSessions() {
  const subjects = computed(() => listSubjects(sessions.value))

  async function refresh(): Promise<void> {
    const token = ++refreshToken
    try {
      const list = await sessionRepository.listSessions()
      if (token !== refreshToken) return
      sessions.value = list
      loaded.value = true
    } catch {
      if (token === refreshToken) loaded.value = true
      reportError(STORAGE_ERROR)
    }
  }

  async function saveNotes(id: string, notes: string): Promise<void> {
    const normalized = normalizeNotes(notes)
    await sessionRepository.updateNotes(id, normalized)
    refreshToken += 1
    sessions.value = sessions.value.map((session) => (
      session.id === id ? { ...session, notes: normalized } : session
    ))
  }

  async function remove(id: string): Promise<void> {
    await sessionRepository.deleteSession(id)
    refreshToken += 1
    sessions.value = applySessionDeletion(sessions.value, null, id).sessions
  }

  return { sessions, loaded, subjects, refresh, saveNotes, remove }
}
