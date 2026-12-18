// @vitest-environment happy-dom
import 'fake-indexeddb/auto'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import PresenceCheck from '../components/PresenceCheck.vue'
import { installCheckIn, resetPresenceCheck, setPresenceCheckHeld } from '../composables/useCheckIn'
import { installSurface } from '../composables/installSurface'
import { installWakeLock } from '../composables/installWakeLock'
import { useSettings } from '../composables/useSettings'
import { useTimer } from '../composables/useTimer'
import { CHECK_IN_NOTICE } from '../domain/checkIn'
import { DEFAULT_SETTINGS } from '../domain/types'
import { db } from '../storage/db'
import { sessionRepository } from '../storage'
import { applySurface, SURFACE_COLORS } from '../theme'
import type { ScreenWakeLock, WakeLockHost } from '../wakeLock'
import TimerView from './TimerView.vue'

interface FakeSentinel extends ScreenWakeLock {
  released: boolean
}

function createWakeHost() {
  const sentinels: FakeSentinel[] = []
  const visibilityListeners = new Set<() => void>()
  const host: WakeLockHost = {
    supported: true,
    visible: true,
    async request() {
      const listeners = new Set<() => void>()
      const sentinel: FakeSentinel = {
        released: false,
        async release() {
          if (sentinel.released) return
          sentinel.released = true
          for (const listener of [...listeners]) listener()
        },
        addEventListener(_type, listener) {
          listeners.add(listener)
        },
        removeEventListener(_type, listener) {
          listeners.delete(listener)
        },
      }
      sentinels.push(sentinel)
      return sentinel
    },
    onVisibilityChange(listener) {
      visibilityListeners.add(listener)
      return () => visibilityListeners.delete(listener)
    },
  }
  return { host, sentinels }
}

const wake = createWakeHost()
const Harness = defineComponent({
  name: 'DiscardHarness',
  setup() {
    return () => h('div', [h(PresenceCheck), h(TimerView)])
  },
})

let router: Router
let wrapper: VueWrapper | null = null

function bodyText(): string {
  return document.body.textContent?.replace(/\s+/g, ' ') ?? ''
}

function themeMeta(): string | null {
  return document.querySelector('meta[name="theme-color"]')?.getAttribute('content') ?? null
}

function buttonByText(text: string): HTMLButtonElement {
  const buttons = [...document.querySelectorAll('button')]
  const found = buttons.find((element) => element.textContent?.replace(/\s+/g, ' ').includes(text))
  if (!(found instanceof HTMLButtonElement)) {
    const labels = buttons.map((button) => button.textContent?.replace(/\s+/g, ' ').trim()).join(' | ')
    throw new Error(`Button not found: ${text}. Have: ${labels}`)
  }
  return found
}

async function clickText(text: string): Promise<void> {
  buttonByText(text).click()
  await flushPromises()
}

function pressKey(key: string, shiftKey = false): void {
  window.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true }))
}

async function startStudying(): Promise<void> {
  await clickText('Tocca per iniziare')
  await vi.waitFor(async () => {
    expect(useTimer().busy.value).toBe(false)
    expect(useTimer().active.value).not.toBeNull()
    expect(await sessionRepository.getActive()).not.toBeNull()
    expect(bodyText()).toContain('In corso')
  })
}

async function openCloseDialog(): Promise<void> {
  await clickText('Chiudi')
  await vi.waitFor(() => {
    expect(bodyText()).toContain('Sei sicuro di voler terminare la sessione?')
  })
}

async function enableSessionGuards(): Promise<void> {
  const settings = useSettings()
  await settings.setKeepScreenAwake(true)
  await settings.setPresenceCheckEnabled(true)
  await settings.setPresenceCheckIntervalMinutes(1)
}

describe('Esci senza salvare', () => {
  beforeAll(async () => {
    document.head.insertAdjacentHTML('beforeend', '<meta name="theme-color" content="#000000">')
    installWakeLock(wake.host)
    installSurface()
    installCheckIn()
    router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', name: 'timer', component: { template: '<div />' } },
        { path: '/storico/:id', name: 'sessione', component: { template: '<div />' } },
      ],
    })
    await router.push('/')
    await router.isReady()
  })

  beforeEach(() => {
    vi.spyOn(sessionRepository, 'saveClosed')
    vi.spyOn(sessionRepository, 'clearActive')
    wrapper = mount(Harness, {
      attachTo: document.body,
      global: { plugins: [router] },
    })
  })

  afterEach(async () => {
    wrapper?.unmount()
    wrapper = null
    const timer = useTimer()
    timer.active.value = null
    timer.summary.value = null
    timer.busy.value = false
    resetPresenceCheck()
    setPresenceCheckHeld(false)
    useSettings().settings.value = { ...DEFAULT_SETTINGS }
    applySurface('light', 'idle')
    vi.restoreAllMocks()
    await db.sessions.clear()
    await db.activeSession.clear()
    await db.settings.clear()
  })

  afterAll(async () => {
    await db.delete()
  })

  it('keeps Annulla, Escape, and the backdrop from saving or discarding', async () => {
    await enableSessionGuards()
    await startStudying()
    await vi.waitFor(() => {
      expect(wake.sentinels.some((sentinel) => !sentinel.released)).toBe(true)
    })
    const activeId = useTimer().active.value?.id

    await openCloseDialog()
    const labels = [...document.querySelectorAll('.confirm-dialog button')].map((button) => button.textContent?.trim())
    expect(labels).toEqual(['Annulla', 'Termina e salva', 'Esci senza salvare'])
    expect(buttonByText('Annulla').classList.contains('btn-secondary')).toBe(true)
    expect(buttonByText('Termina e salva').classList.contains('btn-primary')).toBe(true)
    expect(buttonByText('Esci senza salvare').classList.contains('btn-discard')).toBe(true)
    expect(buttonByText('Esci senza salvare').classList.contains('btn-primary')).toBe(false)

    await vi.waitFor(() => {
      expect(document.activeElement?.textContent).toContain('Annulla')
    })
    pressKey('Tab')
    expect(document.activeElement?.textContent).toContain('Termina e salva')
    pressKey('Tab')
    expect(document.activeElement?.textContent).toContain('Esci senza salvare')
    pressKey('Tab')
    expect(document.activeElement?.textContent).toContain('Annulla')
    pressKey('Tab', true)
    expect(document.activeElement?.textContent).toContain('Esci senza salvare')

    pressKey('Escape')
    await flushPromises()
    expect(bodyText()).not.toContain('Sei sicuro di voler terminare la sessione?')
    expect(bodyText()).toContain('In corso')
    expect(await sessionRepository.getActive()).toMatchObject({ id: activeId })
    expect(await sessionRepository.listSessions()).toEqual([])

    await openCloseDialog()
    await clickText('Annulla')
    expect(bodyText()).not.toContain('Sei sicuro di voler terminare la sessione?')
    expect(useTimer().active.value?.id).toBe(activeId)
    expect(await sessionRepository.listSessions()).toEqual([])
    expect(sessionRepository.saveClosed).not.toHaveBeenCalled()
    expect(sessionRepository.clearActive).not.toHaveBeenCalled()
    expect(wake.sentinels.some((sentinel) => !sentinel.released)).toBe(true)

    await openCloseDialog()
    document.querySelector('.confirm-backdrop')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flushPromises()
    expect(bodyText()).not.toContain('Sei sicuro di voler terminare la sessione?')
    expect(useTimer().active.value?.id).toBe(activeId)
    expect(await sessionRepository.listSessions()).toEqual([])
  })

  it('still saves the session when Termina e salva is confirmed', async () => {
    await enableSessionGuards()
    await startStudying()
    const activeId = useTimer().active.value?.id
    await openCloseDialog()
    await clickText('Termina e salva')

    await vi.waitFor(() => {
      expect(bodyText()).toContain('Sessione chiusa')
    })
    expect(bodyText()).not.toContain('Sei sicuro di voler terminare la sessione?')
    expect(useTimer().active.value).toBeNull()
    const saved = await sessionRepository.listSessions()
    expect(saved).toHaveLength(1)
    expect(saved[0]?.id).toBe(activeId)
    expect(await sessionRepository.getActive()).toBeNull()
    expect(sessionRepository.saveClosed).toHaveBeenCalledOnce()
    expect(document.documentElement.dataset.phase).toBe('idle')
    await vi.waitFor(() => {
      expect(wake.sentinels.length).toBeGreaterThan(0)
      expect(wake.sentinels.every((sentinel) => sentinel.released)).toBe(true)
    })
  })

  it('discards a running session without writing it and clears the check-in', async () => {
    const settings = useSettings()
    await settings.setTheme('dark')
    await enableSessionGuards()
    await startStudying()
    await vi.waitFor(() => {
      expect(themeMeta()).toBe(SURFACE_COLORS.dark.study)
      expect(wake.sentinels.some((sentinel) => !sentinel.released)).toBe(true)
    })

    useTimer().nowMs.value += 60_000
    await flushPromises()
    await vi.waitFor(() => {
      expect(bodyText()).toContain('Stai ancora studiando?')
    })

    await openCloseDialog()
    expect(bodyText()).not.toContain('Stai ancora studiando?')
    await clickText('Esci senza salvare')

    await vi.waitFor(() => {
      expect(bodyText()).toContain('Pausetta?')
      expect(bodyText()).not.toContain('Sei sicuro di voler terminare la sessione?')
    })
    expect(bodyText()).not.toContain('Sessione chiusa')
    expect(bodyText()).not.toContain('Stai ancora studiando?')
    expect(bodyText()).not.toContain(CHECK_IN_NOTICE)
    expect(useTimer().active.value).toBeNull()
    expect(useTimer().summary.value).toBeNull()
    expect(await sessionRepository.listSessions()).toEqual([])
    expect(await sessionRepository.getActive()).toBeNull()
    expect(sessionRepository.saveClosed).not.toHaveBeenCalled()
    expect(sessionRepository.clearActive).toHaveBeenCalled()
    expect(document.documentElement.dataset.phase).toBe('idle')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(themeMeta()).toBe(SURFACE_COLORS.dark.idle)
    await vi.waitFor(() => {
      expect(wake.sentinels.every((sentinel) => sentinel.released)).toBe(true)
    })

    useTimer().nowMs.value += 10 * 60_000
    await flushPromises()
    expect(bodyText()).toContain('Pausetta?')
    expect(bodyText()).not.toContain('Stai ancora studiando?')
    expect(bodyText()).not.toContain(CHECK_IN_NOTICE)
    expect(await sessionRepository.listSessions()).toEqual([])
  })

  it('discards a paused session and clears the automatic-pause notice', async () => {
    await enableSessionGuards()
    await startStudying()
    useTimer().nowMs.value += 60_000
    await flushPromises()
    await vi.waitFor(() => {
      expect(bodyText()).toContain('Stai ancora studiando?')
    })
    useTimer().nowMs.value += 30_000
    await flushPromises()
    await vi.waitFor(() => {
      expect(useTimer().busy.value).toBe(false)
      expect(bodyText()).toContain(CHECK_IN_NOTICE)
      expect(themeMeta()).toBe(SURFACE_COLORS.light.pause)
    })

    await openCloseDialog()
    expect(bodyText()).toContain(CHECK_IN_NOTICE)
    await clickText('Esci senza salvare')

    await vi.waitFor(() => {
      expect(bodyText()).toContain('Pausetta?')
      expect(bodyText()).not.toContain(CHECK_IN_NOTICE)
    })
    expect(bodyText()).not.toContain('Sessione chiusa')
    expect(bodyText()).not.toContain('Stai ancora studiando?')
    expect(useTimer().summary.value).toBeNull()
    expect(await sessionRepository.listSessions()).toEqual([])
    expect(await sessionRepository.getActive()).toBeNull()
    expect(sessionRepository.saveClosed).not.toHaveBeenCalled()
    expect(document.documentElement.dataset.phase).toBe('idle')
    expect(themeMeta()).toBe(SURFACE_COLORS.light.idle)
    await vi.waitFor(() => {
      expect(wake.sentinels.length).toBeGreaterThan(0)
      expect(wake.sentinels.every((sentinel) => sentinel.released)).toBe(true)
    })
  })
})
