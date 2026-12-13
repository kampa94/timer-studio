import { watch } from 'vue'
import { applySurface } from '../theme'
import { useSettings } from './useSettings'
import { useTimer } from './useTimer'

export function installSurface(): void {
  const { settings } = useSettings()
  const { snapshot } = useTimer()

  watch(
    () => [settings.value.theme, snapshot.value?.phase ?? 'idle'] as const,
    ([theme, phase]) => {
      applySurface(theme, phase)
    },
    { immediate: true },
  )
}
