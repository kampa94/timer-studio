import { computed, ref } from 'vue'
import { listSubjects } from '../domain/dashboard'
import { normalizeNotes } from '../domain/notes'
import type { SavedSession } from '../domain/types'
import { sessionRepository } from '../storage'
import { reportError } from './appError'
import { STORAGE_ERROR } from './messages'

const sessions = ref<SavedSession[]>([])
const loaded = ref(false)

export function useSessions() {
  const subjects = computed(() => listSubjects(sessions.value))

  async function refresh(): Promise<void> {
    try {
      sessions.value = await sessionRepository.listSessions()
      loaded.value = true
    } catch {
      loaded.value = true
      reportError(STORAGE_ERROR)
    }
  }

  async function saveNotes(id: string, notes: string): Promise<void> {
    const normalized = normalizeNotes(notes)
    await sessionRepository.updateNotes(id, normalized)
    sessions.value = sessions.value.map((session) => (
      session.id === id ? { ...session, notes: normalized } : session
    ))
  }

  async function remove(id: string): Promise<void> {
    await sessionRepository.deleteSession(id)
    sessions.value = sessions.value.filter((session) => session.id !== id)
  }

  return { sessions, loaded, subjects, refresh, saveNotes, remove }
}
