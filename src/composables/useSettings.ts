import { ref } from 'vue'
import { normalizeSettings } from '../domain/settings'
import { DEFAULT_SETTINGS, type Settings, type Theme } from '../domain/types'
import { settingsRepository } from '../storage'
import { applyTheme } from '../theme'
import { clearError, reportError } from './appError'
import { STORAGE_ERROR } from './messages'
import { createQueue } from './queue'

const settings = ref<Settings>({ ...DEFAULT_SETTINGS })
const status = ref('')
const enqueue = createQueue()

export async function loadSettings(): Promise<Settings> {
  try {
    settings.value = await settingsRepository.get()
    clearError()
  } catch {
    settings.value = { ...DEFAULT_SETTINGS }
    reportError(STORAGE_ERROR)
  }
  return settings.value
}

export function useSettings() {
  async function update(partial: Partial<Pick<Settings, 'theme' | 'defaultDurationMinutes'>>): Promise<void> {
    const next = normalizeSettings({ ...settings.value, ...partial })
    settings.value = next
    applyTheme(next.theme)
    try {
      await enqueue(async () => {
        await settingsRepository.save(settings.value)
      })
      clearError()
      status.value = partial.theme
        ? (next.theme === 'dark' ? 'Tema scuro salvato' : 'Tema chiaro salvato')
        : 'Durata predefinita salvata'
    } catch {
      status.value = ''
      reportError(STORAGE_ERROR)
    }
  }

  function setTheme(theme: Theme): Promise<void> {
    return update({ theme })
  }

  function setDefaultDurationMinutes(minutes: number): Promise<void> {
    return update({ defaultDurationMinutes: minutes })
  }

  return { settings, status, setTheme, setDefaultDurationMinutes }
}
