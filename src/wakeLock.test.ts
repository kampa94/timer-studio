import { describe, expect, it } from 'vitest'
import {
  createWakeLockController,
  isWakeLockSupported,
  shouldHoldWakeLock,
  type ScreenWakeLock,
  type WakeLockHost,
} from './wakeLock'

interface FakeSentinel extends ScreenWakeLock {
  emitRelease(): void
}

function createHost(options?: { supported?: boolean; visible?: boolean }) {
  let visible = options?.visible ?? true
  let failRequest = false
  const listeners = new Set<() => void>()
  const sentinels: FakeSentinel[] = []
  let requests = 0

  const host: WakeLockHost = {
    supported: options?.supported ?? true,
    get visible() {
      return visible
    },
    async request() {
      requests += 1
      if (failRequest) throw new Error('Wake Lock denied')
      const wakeListeners = new Set<() => void>()
      const sentinel: FakeSentinel = {
        released: false,
        async release() {
          if (sentinel.released) return
          sentinel.released = true
          for (const listener of [...wakeListeners]) listener()
        },
        addEventListener(_type, listener) {
          wakeListeners.add(listener)
        },
        removeEventListener(_type, listener) {
          wakeListeners.delete(listener)
        },
        emitRelease() {
          if (sentinel.released) return
          sentinel.released = true
          for (const listener of [...wakeListeners]) listener()
        },
      }
      sentinels.push(sentinel)
      return sentinel
    },
    onVisibilityChange(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }

  return {
    host,
    get requests() {
      return requests
    },
    get sentinel() {
      return sentinels.at(-1) ?? null
    },
    setVisible(next: boolean) {
      visible = next
      for (const listener of [...listeners]) listener()
    },
    setFailRequest(next: boolean) {
      failRequest = next
    },
  }
}

async function flush(): Promise<void> {
  await Promise.resolve()
  await Promise.resolve()
}

describe('wake lock', () => {
  it('holds the lock only while the setting is on and a session is active', () => {
    expect(shouldHoldWakeLock(true, true)).toBe(true)
    expect(shouldHoldWakeLock(true, false)).toBe(false)
    expect(shouldHoldWakeLock(false, true)).toBe(false)
    expect(shouldHoldWakeLock(false, false)).toBe(false)
  })

  it('requests a lock for an active session and releases it when the session ends', async () => {
    const fake = createHost()
    const controller = createWakeLockController(fake.host)

    await controller.sync(shouldHoldWakeLock(true, true))
    expect(fake.requests).toBe(1)
    expect(fake.sentinel?.released).toBe(false)

    await controller.sync(shouldHoldWakeLock(true, true))
    expect(fake.requests).toBe(1)

    await controller.sync(shouldHoldWakeLock(true, false))
    await flush()
    expect(fake.requests).toBe(1)
    expect(fake.sentinel?.released).toBe(true)
  })

  it('does nothing and does not throw when the browser has no Wake Lock', async () => {
    expect(isWakeLockSupported()).toBe(false)
    const fake = createHost({ supported: false })
    const controller = createWakeLockController(fake.host)
    await expect(controller.sync(true)).resolves.toBeUndefined()
    expect(fake.requests).toBe(0)
    expect(controller.supported).toBe(false)
  })

  it('swallows a rejected request and tries again when the page becomes visible', async () => {
    const fake = createHost()
    fake.setFailRequest(true)
    const controller = createWakeLockController(fake.host)

    await expect(controller.sync(true)).resolves.toBeUndefined()
    expect(fake.requests).toBe(1)
    expect(fake.sentinel).toBeNull()

    fake.setFailRequest(false)
    fake.setVisible(false)
    fake.setVisible(true)
    await flush()
    expect(fake.requests).toBe(2)
    expect(fake.sentinel?.released).toBe(false)
  })

  it('waits until the page is visible, then re-acquires after the browser releases the lock', async () => {
    const fake = createHost({ visible: false })
    const controller = createWakeLockController(fake.host)

    await controller.sync(true)
    expect(fake.requests).toBe(0)

    fake.setVisible(true)
    await flush()
    expect(fake.requests).toBe(1)

    fake.setVisible(false)
    fake.sentinel?.emitRelease()
    await flush()
    expect(fake.requests).toBe(1)

    fake.setVisible(true)
    await flush()
    expect(fake.requests).toBe(2)
    expect(fake.sentinel?.released).toBe(false)
  })

  it('releases a lock that arrives after the session has already ended', async () => {
    const resolvers: Array<(sentinel: ScreenWakeLock) => void> = []
    let released = false
    const host: WakeLockHost = {
      supported: true,
      visible: true,
      request() {
        return new Promise((resolve) => {
          resolvers.push(resolve)
        })
      },
      onVisibilityChange() {
        return () => {}
      },
    }
    const controller = createWakeLockController(host)
    const pending = controller.sync(true)
    await controller.sync(false)
    const resolve = resolvers[0]
    if (!resolve) throw new Error('request was not started')
    resolve({
      released: false,
      async release() {
        released = true
      },
      addEventListener() {},
      removeEventListener() {},
    })
    await pending
    expect(released).toBe(true)
  })

  it('stops listening after dispose', async () => {
    const fake = createHost()
    const controller = createWakeLockController(fake.host)
    await controller.sync(true)
    await controller.dispose()
    expect(fake.sentinel?.released).toBe(true)

    fake.setVisible(false)
    fake.setVisible(true)
    await flush()
    await controller.sync(true)
    expect(fake.requests).toBe(1)
  })
})
