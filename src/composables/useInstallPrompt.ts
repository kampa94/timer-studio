import { computed, ref } from 'vue'
import {
  clearInstallDismissed,
  detectInstallPlatform,
  isIosOtherBrowser,
  isStandaloneMode,
  readInstallDismissed,
  shouldOfferInstall,
  writeInstallDismissed,
  type InstallEnvironment,
} from '../domain/install'

export interface BeforeInstallPromptEvent extends Event {
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
  prompt(): Promise<void>
}

const environment = ref<InstallEnvironment>(readEnvironment())
const dismissed = ref(readInstallDismissed(browserStorage()))
const forced = ref(false)
const deferredPrompt = ref<BeforeInstallPromptEvent | null>(null)
let listening = false

function browserStorage(): Storage | null {
  if (typeof localStorage === 'undefined') return null
  return localStorage
}

function readEnvironment(): InstallEnvironment {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      userAgent: '',
      platform: '',
      maxTouchPoints: 0,
      displayModeStandalone: false,
      navigatorStandalone: false,
    }
  }
  const nav = navigator as Navigator & { standalone?: boolean }
  let displayModeStandalone = false
  try {
    displayModeStandalone = window.matchMedia('(display-mode: standalone)').matches
  } catch {
    displayModeStandalone = false
  }
  return {
    userAgent: nav.userAgent ?? '',
    platform: nav.platform ?? '',
    maxTouchPoints: nav.maxTouchPoints ?? 0,
    displayModeStandalone,
    navigatorStandalone: nav.standalone === true,
  }
}

function refreshEnvironment(): void {
  environment.value = readEnvironment()
}

export function listenForInstallPrompt(): void {
  if (listening || typeof window === 'undefined') return
  listening = true
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferredPrompt.value = event as BeforeInstallPromptEvent
  })
  window.addEventListener('appinstalled', () => {
    deferredPrompt.value = null
    refreshEnvironment()
  })
  try {
    window.matchMedia('(display-mode: standalone)').addEventListener('change', refreshEnvironment)
  } catch {
    // The mode is read again the next time the page loads.
  }
}

export function useInstallPrompt() {
  listenForInstallPrompt()

  const platform = computed(() => detectInstallPlatform(environment.value))
  const standalone = computed(() => isStandaloneMode(environment.value))
  const visible = computed(() => forced.value || shouldOfferInstall(environment.value, dismissed.value))
  const nativeInstallAvailable = computed(() => deferredPrompt.value !== null)
  const iosOtherBrowser = computed(() => platform.value === 'ios' && isIosOtherBrowser(environment.value.userAgent))

  function dismiss(): void {
    forced.value = false
    dismissed.value = true
    writeInstallDismissed(browserStorage())
  }

  function reopen(): void {
    clearInstallDismissed(browserStorage())
    dismissed.value = false
    forced.value = true
  }

  async function install(): Promise<void> {
    const promptEvent = deferredPrompt.value
    if (!promptEvent) return
    deferredPrompt.value = null
    try {
      await promptEvent.prompt()
      const choice = await promptEvent.userChoice
      if (choice.outcome === 'accepted') {
        forced.value = false
        dismissed.value = true
        writeInstallDismissed(browserStorage())
      }
    } catch {
      // The browser refused the prompt. The manual steps stay available.
    }
  }

  return {
    platform,
    standalone,
    visible,
    nativeInstallAvailable,
    iosOtherBrowser,
    dismiss,
    reopen,
    install,
  }
}
