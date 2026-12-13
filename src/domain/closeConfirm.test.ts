import { describe, expect, it } from 'vitest'
import {
  CLOSE_CONFIRM_ACCEPT,
  CLOSE_CONFIRM_CANCEL,
  CLOSE_CONFIRM_QUESTION,
  reduceClosePrompt,
  type ClosePromptAction,
} from './closeConfirm'

describe('close confirmation', () => {
  it('asks in Italian, with Annulla and Termina e salva', () => {
    expect(CLOSE_CONFIRM_QUESTION).toBe('Sei sicuro di voler terminare la sessione?')
    expect(CLOSE_CONFIRM_CANCEL).toBe('Annulla')
    expect(CLOSE_CONFIRM_ACCEPT).toBe('Termina e salva')
  })

  it('opens the prompt when Chiudi is pressed and does not save yet', () => {
    expect(reduceClosePrompt('closed', 'request')).toEqual({ prompt: 'open', save: false })
    expect(reduceClosePrompt('open', 'request')).toEqual({ prompt: 'open', save: false })
  })

  it('keeps a running or paused session going when the prompt is cancelled', () => {
    for (const action of ['cancel', 'escape', 'backdrop'] as const satisfies readonly ClosePromptAction[]) {
      expect(reduceClosePrompt('open', action)).toEqual({ prompt: 'closed', save: false })
    }
  })

  it('saves only when the session end is confirmed', () => {
    expect(reduceClosePrompt('open', 'confirm')).toEqual({ prompt: 'closed', save: true })
  })

  it('ignores confirm and dismissals while the prompt is already closed', () => {
    for (const action of ['cancel', 'confirm', 'escape', 'backdrop'] as const satisfies readonly ClosePromptAction[]) {
      expect(reduceClosePrompt('closed', action)).toEqual({ prompt: 'closed', save: false })
    }
  })
})
