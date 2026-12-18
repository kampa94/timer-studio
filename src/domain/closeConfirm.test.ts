import { describe, expect, it } from 'vitest'
import {
  CLOSE_CONFIRM_ACCEPT,
  CLOSE_CONFIRM_CANCEL,
  CLOSE_CONFIRM_DISCARD,
  CLOSE_CONFIRM_QUESTION,
  reduceClosePrompt,
  type ClosePromptAction,
} from './closeConfirm'

const idle = { prompt: 'closed' as const, save: false, discard: false }

describe('close confirmation', () => {
  it('asks in Italian, with Annulla, Termina e salva, and Esci senza salvare', () => {
    expect(CLOSE_CONFIRM_QUESTION).toBe('Sei sicuro di voler terminare la sessione?')
    expect(CLOSE_CONFIRM_CANCEL).toBe('Annulla')
    expect(CLOSE_CONFIRM_ACCEPT).toBe('Termina e salva')
    expect(CLOSE_CONFIRM_DISCARD).toBe('Esci senza salvare')
  })

  it('opens the prompt when Chiudi is pressed and does not save yet', () => {
    expect(reduceClosePrompt('closed', 'request')).toEqual({ prompt: 'open', save: false, discard: false })
    expect(reduceClosePrompt('open', 'request')).toEqual({ prompt: 'open', save: false, discard: false })
  })

  it('keeps a running or paused session going when the prompt is cancelled', () => {
    for (const action of ['cancel', 'escape', 'backdrop'] as const satisfies readonly ClosePromptAction[]) {
      expect(reduceClosePrompt('open', action)).toEqual(idle)
    }
  })

  it('saves only when the session end is confirmed', () => {
    expect(reduceClosePrompt('open', 'confirm')).toEqual({ prompt: 'closed', save: true, discard: false })
  })

  it('drops the session without saving when Esci senza salvare is chosen', () => {
    expect(reduceClosePrompt('open', 'discard')).toEqual({ prompt: 'closed', save: false, discard: true })
  })

  it('ignores confirm, discard, and dismissals while the prompt is already closed', () => {
    for (const action of ['cancel', 'confirm', 'discard', 'escape', 'backdrop'] as const satisfies readonly ClosePromptAction[]) {
      expect(reduceClosePrompt('closed', action)).toEqual(idle)
    }
  })
})
