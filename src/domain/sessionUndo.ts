export const SAVED_TOAST_MS = 6_000
export const DELETED_TOAST_MS = 2_500

export type ToastState =
  | { kind: 'saved'; sessionId: string; expiresAt: number }
  | { kind: 'deleted'; expiresAt: number }

export type ToastAction =
  | { type: 'saved'; sessionId: string }
  | { type: 'dismiss' }
  | { type: 'delete' }
  | { type: 'expire' }

export function toastAfterClose(savedId: string | null, now: number): ToastState | null {
  if (!savedId) return null
  return { kind: 'saved', sessionId: savedId, expiresAt: now + SAVED_TOAST_MS }
}

export function reduceToast(state: ToastState | null, action: ToastAction, now: number): ToastState | null {
  switch (action.type) {
    case 'saved':
      return toastAfterClose(action.sessionId, now)
    case 'dismiss':
      return null
    case 'delete':
      if (!state || state.kind !== 'saved') return state
      return { kind: 'deleted', expiresAt: now + DELETED_TOAST_MS }
    case 'expire':
      if (!state || now < state.expiresAt) return state
      return null
    default:
      return state
  }
}

export function applySessionDeletion<T extends { id: string }>(
  sessions: readonly T[],
  summary: T | null,
  sessionId: string,
): { sessions: T[]; summary: T | null } {
  return {
    sessions: sessions.filter((session) => session.id !== sessionId),
    summary: summary?.id === sessionId ? null : summary,
  }
}
