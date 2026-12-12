export interface ScreenWakeLock {
  released: boolean
  release(): Promise<void>
  addEventListener(type: 'release', listener: () => void): void
  removeEventListener(type: 'release', listener: () => void): void
}

export interface WakeLockHost {
  readonly supported: boolean
  readonly visible: boolean
  request(): Promise<ScreenWakeLock>
  onVisibilityChange(listener: () => void): () => void
}

export interface WakeLockController {
  readonly supported: boolean
  sync(shouldHold: boolean): Promise<void>
  dispose(): Promise<void>
}

export function isWakeLockSupported(): boolean {
  if (typeof navigator === 'undefined') return false
  try {
    const candidate = navigator as Navigator & { wakeLock?: { request?: unknown } }
    return typeof candidate.wakeLock?.request === 'function'
  } catch {
    return false
  }
}

/** The screen stays awake for a running session, including while it is paused. */
export function shouldHoldWakeLock(keepScreenAwake: boolean, sessionActive: boolean): boolean {
  return keepScreenAwake && sessionActive
}

export function createWakeLockController(host: WakeLockHost): WakeLockController {
  let sentinel: ScreenWakeLock | null = null
  let shouldHold = false
  let generation = 0
  let disposed = false

  function onRelease(): void {
    sentinel = null
    if (!shouldHold || disposed || !host.supported || !host.visible) return
    void acquire()
  }

  async function acquire(): Promise<void> {
    if (disposed || !shouldHold || !host.supported || !host.visible) return
    if (sentinel && !sentinel.released) return
    const generationAtStart = generation
    let next: ScreenWakeLock
    try {
      next = await host.request()
    } catch {
      return
    }
    const replaced = Boolean(sentinel && !sentinel.released)
    const stale = disposed || !shouldHold || !host.visible || generationAtStart !== generation || replaced
    if (stale) {
      try {
        await next.release()
      } catch {
        // The browser may already have dropped the lock.
      }
      return
    }
    sentinel = next
    next.addEventListener('release', onRelease)
  }

  async function releaseHeld(): Promise<void> {
    generation += 1
    const current = sentinel
    sentinel = null
    if (!current || current.released) return
    current.removeEventListener('release', onRelease)
    try {
      await current.release()
    } catch {
      // Already released by the browser.
    }
  }

  const stopWatching = host.onVisibilityChange(() => {
    if (sentinel?.released) sentinel = null
    if (!shouldHold || disposed || !host.supported || !host.visible) return
    void acquire()
  })

  return {
    supported: host.supported,
    async sync(hold: boolean): Promise<void> {
      if (disposed) return
      shouldHold = hold
      if (hold) await acquire()
      else await releaseHeld()
    },
    async dispose(): Promise<void> {
      disposed = true
      shouldHold = false
      stopWatching()
      await releaseHeld()
    },
  }
}
