import { describe, expect, it } from 'vitest'
import {
  INSTALL_DISMISS_KEY,
  detectMobileOs,
  evaluateInstallOffer,
  isIosSafari,
  isRunningStandalone,
  readInstallDismissed,
  shouldOfferInstall,
  writeInstallDismissed,
  type ClientHints,
} from './pwaInstall'

const IPHONE_SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const IPHONE_CHROME = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1'
const IPHONE_FIREFOX = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/128.0 Mobile/15E148 Safari/605.1.15'
const IPAD = 'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const ANDROID_CHROME = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.6478.122 Mobile Safari/537.36'
const DESKTOP = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
const MAC_SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15'

function hints(partial: Partial<ClientHints> & Pick<ClientHints, 'userAgent'>): ClientHints {
  return {
    platform: 'Linux',
    maxTouchPoints: 0,
    displayModeStandalone: false,
    navigatorStandalone: false,
    ...partial,
  }
}

describe('mobile detection', () => {
  it('recognizes iPhone, iPad, and Android phones', () => {
    expect(detectMobileOs(hints({ userAgent: IPHONE_SAFARI, platform: 'iPhone', maxTouchPoints: 5 }))).toBe('ios')
    expect(detectMobileOs(hints({ userAgent: IPAD, platform: 'iPad', maxTouchPoints: 5 }))).toBe('ios')
    expect(detectMobileOs(hints({ userAgent: ANDROID_CHROME, platform: 'Linux armv8l', maxTouchPoints: 5 }))).toBe('android')
    expect(detectMobileOs(hints({ userAgent: DESKTOP }))).toBe('other')
  })

  it('treats an iPadOS desktop user agent with touch as iOS', () => {
    expect(detectMobileOs(hints({
      userAgent: MAC_SAFARI,
      platform: 'MacIntel',
      maxTouchPoints: 5,
    }))).toBe('ios')
    expect(detectMobileOs(hints({
      userAgent: MAC_SAFARI,
      platform: 'MacIntel',
      maxTouchPoints: 0,
    }))).toBe('other')
  })

  it('does not treat Android Chrome as Safari on iOS', () => {
    expect(detectMobileOs(hints({ userAgent: ANDROID_CHROME }))).toBe('android')
    expect(isIosSafari(ANDROID_CHROME, 'android')).toBe(false)
  })
})

describe('iOS browser', () => {
  it('accepts Safari and flags other iOS browsers', () => {
    expect(isIosSafari(IPHONE_SAFARI, 'ios')).toBe(true)
    expect(isIosSafari(IPAD, 'ios')).toBe(true)
    expect(isIosSafari(IPHONE_CHROME, 'ios')).toBe(false)
    expect(isIosSafari(IPHONE_FIREFOX, 'ios')).toBe(false)
    expect(isIosSafari(MAC_SAFARI, 'other')).toBe(false)
    expect(isIosSafari(MAC_SAFARI, 'ios')).toBe(true)
  })
})

describe('standalone display', () => {
  it('is installed when display-mode standalone matches or navigator.standalone is true', () => {
    expect(isRunningStandalone({ displayModeStandalone: true, navigatorStandalone: false })).toBe(true)
    expect(isRunningStandalone({ displayModeStandalone: false, navigatorStandalone: true })).toBe(true)
    expect(isRunningStandalone({ displayModeStandalone: false, navigatorStandalone: false })).toBe(false)
  })
})

describe('install offer', () => {
  it('shows on a mobile browser that is not installed and not dismissed', () => {
    expect(evaluateInstallOffer(hints({ userAgent: ANDROID_CHROME }), false).show).toBe(true)
    expect(evaluateInstallOffer(hints({ userAgent: IPHONE_SAFARI, platform: 'iPhone' }), false)).toMatchObject({
      os: 'ios',
      iosSafari: true,
      standalone: false,
      show: true,
    })
    expect(evaluateInstallOffer(hints({ userAgent: IPHONE_CHROME, platform: 'iPhone' }), false)).toMatchObject({
      os: 'ios',
      iosSafari: false,
      show: true,
    })
  })

  it('hides in standalone mode, after dismiss, after install, and on desktop', () => {
    expect(shouldOfferInstall({ os: 'android', standalone: true, dismissed: false })).toBe(false)
    expect(shouldOfferInstall({ os: 'ios', standalone: false, dismissed: true })).toBe(false)
    expect(shouldOfferInstall({ os: 'android', standalone: false, dismissed: false, installed: true })).toBe(false)
    expect(shouldOfferInstall({ os: 'other', standalone: false, dismissed: false })).toBe(false)

    expect(evaluateInstallOffer(hints({
      userAgent: IPHONE_SAFARI,
      platform: 'iPhone',
      navigatorStandalone: true,
    }), false).show).toBe(false)

    expect(evaluateInstallOffer(hints({
      userAgent: ANDROID_CHROME,
      displayModeStandalone: true,
    }), false).show).toBe(false)

    expect(evaluateInstallOffer(hints({ userAgent: DESKTOP }), false).show).toBe(false)
  })
})

describe('install dismiss flag', () => {
  it('persists the local dismiss marker', () => {
    const values = new Map<string, string>()
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        values.set(key, value)
      },
    }

    expect(readInstallDismissed(storage)).toBe(false)
    writeInstallDismissed(storage)
    expect(values.get(INSTALL_DISMISS_KEY)).toBe('1')
    expect(readInstallDismissed(storage)).toBe(true)
    expect(readInstallDismissed(null)).toBe(false)
  })

  it('treats a storage failure as not dismissed', () => {
    const storage = {
      getItem: () => {
        throw new Error('denied')
      },
    }
    expect(readInstallDismissed(storage)).toBe(false)
  })
})
