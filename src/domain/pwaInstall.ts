export type MobileOs = 'ios' | 'android' | 'other'

export interface ClientHints {
  userAgent: string
  platform: string
  maxTouchPoints: number
  displayModeStandalone: boolean
  navigatorStandalone: boolean
}

export const INSTALL_DISMISS_KEY = 'timer-studio-pwa-install-dismissed'

const OTHER_IOS_BROWSER = /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo|GSA\/|FBAN|FBAV|Instagram|Line\//i

export function detectMobileOs(hints: Pick<ClientHints, 'userAgent' | 'platform' | 'maxTouchPoints'>): MobileOs {
  const userAgent = hints.userAgent ?? ''
  if (/android/i.test(userAgent)) return 'android'
  if (/iPad|iPhone|iPod/i.test(userAgent)) return 'ios'
  // iPadOS 13+ reports a desktop Macintosh UA. A touch Mac can match this too.
  if (hints.platform === 'MacIntel' && hints.maxTouchPoints > 1) return 'ios'
  return 'other'
}

export function isIosSafari(userAgent: string, os: MobileOs): boolean {
  if (os !== 'ios') return false
  return !OTHER_IOS_BROWSER.test(userAgent ?? '')
}

/** Installed PWA: Chromium `display-mode: standalone`, or iOS Safari `navigator.standalone`. */
export function isRunningStandalone(hints: Pick<ClientHints, 'displayModeStandalone' | 'navigatorStandalone'>): boolean {
  return hints.displayModeStandalone || hints.navigatorStandalone
}

export function shouldOfferInstall(input: {
  os: MobileOs
  standalone: boolean
  dismissed: boolean
  installed?: boolean
}): boolean {
  if (input.standalone || input.dismissed || input.installed) return false
  return input.os === 'ios' || input.os === 'android'
}

export function evaluateInstallOffer(hints: ClientHints, dismissed: boolean, installed = false): {
  os: MobileOs
  standalone: boolean
  iosSafari: boolean
  show: boolean
} {
  const os = detectMobileOs(hints)
  const standalone = isRunningStandalone(hints)
  return {
    os,
    standalone,
    iosSafari: isIosSafari(hints.userAgent, os),
    show: shouldOfferInstall({ os, standalone, dismissed, installed }),
  }
}

export function readInstallDismissed(storage: Pick<Storage, 'getItem'> | null | undefined): boolean {
  if (!storage) return false
  try {
    return storage.getItem(INSTALL_DISMISS_KEY) === '1'
  } catch {
    return false
  }
}

export function writeInstallDismissed(storage: Pick<Storage, 'setItem'> | null | undefined): void {
  if (!storage) return
  try {
    storage.setItem(INSTALL_DISMISS_KEY, '1')
  } catch {
    // Private mode can reject localStorage. The banner simply returns next time.
  }
}
