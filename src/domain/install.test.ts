import { describe, expect, it } from 'vitest'
import {
  INSTALL_DISMISS_KEY,
  clearInstallDismissed,
  detectInstallPlatform,
  isIosOtherBrowser,
  isStandaloneMode,
  readInstallDismissed,
  shouldOfferInstall,
  writeInstallDismissed,
  type DismissStorage,
  type InstallEnvironment,
} from './install'

const IPHONE_SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const IPHONE_CHROME = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.108 Mobile/15E148 Safari/604.1'
const IPHONE_FIREFOX = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/128.0 Mobile/15E148 Safari/605.1.15'
const IPAD = 'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.6478.122 Mobile Safari/537.36'
const DESKTOP = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'

function env(partial: Partial<InstallEnvironment> = {}): InstallEnvironment {
  return {
    userAgent: '',
    platform: '',
    maxTouchPoints: 0,
    displayModeStandalone: false,
    navigatorStandalone: false,
    ...partial,
  }
}

function memoryStorage(initial?: Record<string, string>): DismissStorage & { snapshot(): Record<string, string> } {
  const map = new Map(Object.entries(initial ?? {}))
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => { map.set(key, value) },
    removeItem: (key) => { map.delete(key) },
    snapshot: () => Object.fromEntries(map),
  }
}

describe('mobile and standalone detection', () => {
  it('recognises iPhone, iPad, and iPadOS masquerading as a Mac', () => {
    expect(detectInstallPlatform(env({ userAgent: IPHONE_SAFARI }))).toBe('ios')
    expect(detectInstallPlatform(env({ userAgent: IPAD }))).toBe('ios')
    expect(detectInstallPlatform(env({
      userAgent: DESKTOP,
      platform: 'MacIntel',
      maxTouchPoints: 5,
    }))).toBe('ios')
  })

  it('recognises Android and leaves desktop browsers alone', () => {
    expect(detectInstallPlatform(env({ userAgent: ANDROID }))).toBe('android')
    expect(detectInstallPlatform(env({
      userAgent: DESKTOP,
      platform: 'MacIntel',
      maxTouchPoints: 0,
    }))).toBe('other')
    expect(detectInstallPlatform(env({ userAgent: DESKTOP, platform: 'Linux x86_64' }))).toBe('other')
  })

  it('treats display-mode standalone and the legacy iOS flag as an installed app', () => {
    expect(isStandaloneMode(env({ displayModeStandalone: true }))).toBe(true)
    expect(isStandaloneMode(env({ navigatorStandalone: true }))).toBe(true)
    expect(isStandaloneMode(env())).toBe(false)
  })

  it('offers the card on a phone browser that is not installed and not dismissed', () => {
    expect(shouldOfferInstall(env({ userAgent: IPHONE_SAFARI }), false)).toBe(true)
    expect(shouldOfferInstall(env({ userAgent: ANDROID }), false)).toBe(true)
    expect(shouldOfferInstall(env({ userAgent: IPAD }), false)).toBe(true)
  })

  it('hides the card on desktop, in standalone mode, and after dismiss', () => {
    expect(shouldOfferInstall(env({ userAgent: DESKTOP }), false)).toBe(false)
    expect(shouldOfferInstall(env({
      userAgent: ANDROID,
      displayModeStandalone: true,
    }), false)).toBe(false)
    expect(shouldOfferInstall(env({
      userAgent: IPHONE_SAFARI,
      navigatorStandalone: true,
    }), false)).toBe(false)
    expect(shouldOfferInstall(env({ userAgent: ANDROID }), true)).toBe(false)
    expect(shouldOfferInstall(env({
      userAgent: IPHONE_SAFARI,
      displayModeStandalone: true,
    }), false)).toBe(false)
  })

  it('flags iOS browsers other than Safari and leaves Safari unmarked', () => {
    expect(isIosOtherBrowser(IPHONE_SAFARI)).toBe(false)
    expect(isIosOtherBrowser(IPHONE_CHROME)).toBe(true)
    expect(isIosOtherBrowser(IPHONE_FIREFOX)).toBe(true)
    expect(isIosOtherBrowser(ANDROID)).toBe(false)
  })
})

describe('install dismiss persistence', () => {
  it('writes, reads, and clears the local flag', () => {
    const storage = memoryStorage()
    expect(readInstallDismissed(storage)).toBe(false)

    writeInstallDismissed(storage)
    expect(readInstallDismissed(storage)).toBe(true)
    expect(storage.snapshot()).toEqual({ [INSTALL_DISMISS_KEY]: '1' })

    clearInstallDismissed(storage)
    expect(readInstallDismissed(storage)).toBe(false)
    expect(storage.snapshot()).toEqual({})
  })

  it('ignores a missing store and a store that throws', () => {
    const denied: DismissStorage = {
      getItem() { throw new Error('denied') },
      setItem() { throw new Error('denied') },
      removeItem() { throw new Error('denied') },
    }
    expect(readInstallDismissed(null)).toBe(false)
    expect(readInstallDismissed(denied)).toBe(false)
    expect(() => writeInstallDismissed(denied)).not.toThrow()
    expect(() => clearInstallDismissed(null)).not.toThrow()
  })
})
