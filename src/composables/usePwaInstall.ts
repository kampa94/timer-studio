import { computed, ref } from 'vue'
import {
  detectMobileOs,
  isIosSafari,
  isRunningStandalone,
  readInstallDismissed,
  shouldOfferInstall,
  writeInstallDismissed,
  type MobileOs,
} from '../domain/pwaInstall'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const os = ref<MobileOs>('other')
const iosSafari = ref(false)
const standalone = ref(false)
const dismissed = ref(false)
const installed = ref(false)
const forced = ref(false)
const canNativeInstall = ref(false)
const prompting = ref(false)

let deferredPrompt: BeforeInstallPromptEvent | null = null
let listening = false

function browserStorage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function refreshEnvironment(): void {
  const nav = navigator as Navigator & { standalone?: boolean }
  const userAgent = nav.userAgent ?? ''
  const detected = detectMobileOs({
    userAgent,
    platform: nav.platform ?? '',
    maxTouchPoints: nav.maxTouchPoints ?? 0,
  })
  os.value = detected
  iosSafari.value = isIosSafari(userAgent, detected)
  standalone.value = isRunningStandalone({
    displayModeStandalone: window.matchMedia('(display-mode: standalone)').matches,
    navigatorStandalone: nav.standalone === true,
  })
  dismissed.value = readInstallDismissed(browserStorage())
}

export function installPwaListeners(): void {
  if (listening || typeof window === 'undefined') return
  listening = true
  refreshEnvironment()

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferredPrompt = event as BeforeInstallPromptEvent
    canNativeInstall.value = true
  })

  window.addEventListener('appinstalled', () => {
    installed.value = true
    forced.value = false
    deferredPrompt = null
    canNativeInstall.value = false
  })

  window.matchMedia('(display-mode: standalone)').addEventListener?.('change', refreshEnvironment)
}

export function usePwaInstall() {
  const autoVisible = computed(() => shouldOfferInstall({
    os: os.value,
    standalone: standalone.value,
    dismissed: dismissed.value,
    installed: installed.value,
  }))

  const visible = computed(() => autoVisible.value || forced.value)

  function dismissForever(): void {
    dismissed.value = true
    forced.value = false
    writeInstallDismissed(browserStorage())
  }

  function openGuide(): void {
    forced.value = true
  }

  function closeGuide(): void {
    forced.value = false
  }

  async function promptInstall(): Promise<void> {
    const pending = deferredPrompt
    if (!pending || prompting.value) return
    prompting.value = true
    try {
      await pending.prompt()
      const choice = await pending.userChoice
      if (choice.outcome === 'accepted') {
        installed.value = true
        forced.value = false
      }
    } catch {
      // The browser can reject a prompt that was already consumed.
    } finally {
      deferredPrompt = null
      canNativeInstall.value = false
      prompting.value = false
    }
  }

  return {
    os,
    iosSafari,
    canNativeInstall,
    prompting,
    visible,
    autoVisible,
    openGuide,
    closeGuide,
    dismissForever,
    promptInstall,
  }
}
