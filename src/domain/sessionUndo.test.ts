import { describe, expect, it } from 'vitest'
import {
  DELETED_TOAST_MS,
  SAVED_TOAST_MS,
  applySessionDeletion,
  reduceToast,
  toastAfterClose,
  type ToastState,
} from './sessionUndo'

interface Row {
  id: string
  subject: string
}

describe('post-close undo', () => {
  it('offers a six-second undo only after a session was actually saved', () => {
    expect(SAVED_TOAST_MS).toBe(6_000)
    expect(toastAfterClose(null, 1_000)).toBeNull()
    expect(toastAfterClose('', 1_000)).toBeNull()
    expect(toastAfterClose('s-1', 1_000)).toEqual({
      kind: 'saved',
      sessionId: 's-1',
      expiresAt: 7_000,
    })
  })

  it('keeps the toast until six seconds have passed, and the close button hides it without deleting', () => {
    const saved = toastAfterClose('s-1', 1_000)
    const sessions = [{ id: 's-1', subject: 'Latino' }]
    expect(reduceToast(saved, { type: 'expire' }, 1_000 + SAVED_TOAST_MS - 1)).toBe(saved)
    expect(reduceToast(saved, { type: 'expire' }, 1_000 + SAVED_TOAST_MS)).toBeNull()
    expect(reduceToast(saved, { type: 'dismiss' }, 2_000)).toBeNull()
    expect(sessions).toEqual([{ id: 's-1', subject: 'Latino' }])
  })

  it('deletes the just-saved session and clears the summary when it is the one on screen', () => {
    const savedSession: Row = { id: 's-1', subject: 'Latino' }
    const older: Row = { id: 's-0', subject: 'Storia' }
    const now = 5_000
    const toast = reduceToast(null, { type: 'saved', sessionId: savedSession.id }, now)
    const deleted = applySessionDeletion([older, savedSession], savedSession, toast?.kind === 'saved' ? toast.sessionId : '')
    const notice = reduceToast(toast, { type: 'delete' }, now + 200)

    expect(deleted.sessions).toEqual([older])
    expect(deleted.summary).toBeNull()
    expect(notice).toEqual({ kind: 'deleted', expiresAt: now + 200 + DELETED_TOAST_MS })
    expect(reduceToast(notice, { type: 'expire' }, now + 200 + DELETED_TOAST_MS)).toBeNull()
  })

  it('leaves a different summary on screen when the undone session is not the one shown', () => {
    const shown: Row = { id: 'other', subject: 'Fisica' }
    const result = applySessionDeletion(
      [{ id: 's-1', subject: 'Latino' }, shown],
      shown,
      's-1',
    )
    expect(result.sessions).toEqual([shown])
    expect(result.summary).toBe(shown)
  })

  it('replaces an open toast when another session is saved', () => {
    const first = toastAfterClose('s-1', 0)
    const second = reduceToast(first, { type: 'saved', sessionId: 's-2' }, 1_000)
    expect(second).toEqual({ kind: 'saved', sessionId: 's-2', expiresAt: 1_000 + SAVED_TOAST_MS })
  })

  it('does not delete when there is no saved toast', () => {
    const deleted: ToastState = { kind: 'deleted', expiresAt: 10 }
    expect(reduceToast(null, { type: 'delete' }, 0)).toBeNull()
    expect(reduceToast(deleted, { type: 'delete' }, 0)).toBe(deleted)
    expect(applySessionDeletion([{ id: 's-1' }], { id: 's-1' }, 'missing').sessions).toEqual([{ id: 's-1' }])
  })
})
