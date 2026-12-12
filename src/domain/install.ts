export type InstallPlatform = 'ios' | 'android' | 'other'

export interface InstallEnvironment {
  userAgent: string
  /** `navigator.platform`. Used for iPadOS, which reports itself as a Mac. */
  platform: string
  maxTouchPoints: number
  /** `matchMedia('(display-mode: standalone)').matches` */
  displayModeStandalone: boolean
  /** Legacy iOS flag, `navigator.standalone === true`. */
  navigatorStandalone: boolean
}

export const INSTALL_DISMISS_KEY = 'timer-studio-install-dismissed'

const IOS_DEVICE = /iPad|iPhone|iPod/i
/** Browsers on iOS other than Safari. Home-screen install only works from Safari. */
const IOS_OTHER_BROWSER = /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|OPT\//i

export interface DismissStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export function detectInstallPlatform(
  env: Pick<InstallEnvironment, 'userAgent' | 'platform' | 'maxTouchPoints'>,
): InstallPlatform {
  const userAgent = env.userAgent ?? ''
  if (IOS_DEVICE.test(userAgent)) return 'ios'
  if (env.platform === 'MacIntel' && env.maxTouchPoints > 1) return 'ios'
  if (/Android/i.test(userAgent)) return 'android'
  return 'other'
}

export function isIosOtherBrowser(userAgent: string): boolean {
  return IOS_OTHER_BROWSER.test(userAgent ?? '')
}

export function isStandaloneMode(
  env: Pick<InstallEnvironment, 'displayModeStandalone' | 'navigatorStandalone'>,
): boolean {
  return env.displayModeStandalone === true || env.navigatorStandalone === true
}

/** The automatic card: a phone browser that is not already the installed app, and not dismissed. */
export function shouldOfferInstall(env: InstallEnvironment, dismissed: boolean): boolean {
  if (dismissed) return false
  if (isStandaloneMode(env)) return false
  const platform = detectInstallPlatform(env)
  return platform === 'ios' || platform === 'android'
}

export function readInstallDismissed(storage: DismissStorage | null | undefined): boolean {
  if (!storage) return false
  try {
    return storage.getItem(INSTALL_DISMISS_KEY) === '1'
  } catch {
    return false
  }
}

export function writeInstallDismissed(storage: DismissStorage | null | undefined): void {
  if (!storage) return
  try {
    storage.setItem(INSTALL_DISMISS_KEY, '1')
  } catch {
    // Private mode can reject localStorage. The in-memory flag still hides the card.
  }
}

export function clearInstallDismissed(storage: DismissStorage | null | undefined): void {
  if (!storage) return
  try {
    storage.removeItem(INSTALL_DISMISS_KEY)
  } catch {
    // Ignore storage failures. The caller still opens the card for this visit.
  }
}
