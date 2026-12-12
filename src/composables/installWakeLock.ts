import { watch } from 'vue'
import { createWakeLockController, isWakeLockSupported, shouldHoldWakeLock, type ScreenWakeLock, type WakeLockHost } from '../wakeLock'
import { useSettings } from './useSettings'
import { useTimer } from './useTimer'

export function browserWakeLockHost(): WakeLockHost {
  return {
    supported: isWakeLockSupported(),
    get visible() {
      return typeof document === 'undefined' || document.visibilityState === 'visible'
    },
    async request(): Promise<ScreenWakeLock> {
      const sentinel = await navigator.wakeLock.request('screen')
      return {
        get released() {
          return sentinel.released
        },
        release: () => sentinel.release(),
        addEventListener: (type, listener) => {
          sentinel.addEventListener(type, listener)
        },
        removeEventListener: (type, listener) => {
          sentinel.removeEventListener(type, listener)
        },
      }
    },
    onVisibilityChange(listener) {
      if (typeof document === 'undefined') return () => {}
      document.addEventListener('visibilitychange', listener)
      return () => document.removeEventListener('visibilitychange', listener)
    },
  }
}

export function installWakeLock(host: WakeLockHost = browserWakeLockHost()): void {
  const controller = createWakeLockController(host)
  const { settings } = useSettings()
  const { active } = useTimer()

  watch(
    () => shouldHoldWakeLock(settings.value.keepScreenAwake, active.value !== null),
    (hold) => {
      void controller.sync(hold)
    },
    { immediate: true },
  )
}
