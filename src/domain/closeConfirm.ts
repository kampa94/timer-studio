/** Shown when Chiudi is pressed during a running or paused session. */
export const CLOSE_CONFIRM_QUESTION = 'Sei sicuro di voler terminare la sessione?'
export const CLOSE_CONFIRM_CANCEL = 'Annulla'
export const CLOSE_CONFIRM_ACCEPT = 'Termina e salva'
export const CLOSE_CONFIRM_DISCARD = 'Esci senza salvare'

export type ClosePrompt = 'closed' | 'open'

export type ClosePromptAction = 'request' | 'cancel' | 'confirm' | 'discard' | 'escape' | 'backdrop'

export interface ClosePromptResult {
  prompt: ClosePrompt
  /** True only after Termina e salva. Dismiss paths never save or stop the clock. */
  save: boolean
  /** True only after Esci senza salvare. Discard drops the session without writing it. */
  discard: boolean
}

/**
 * Chiudi opens a confirmation. Annulla, Escape and the backdrop close it
 * without saving. Termina e salva asks the timer to close and save.
 * Esci senza salvare asks the timer to drop the session without writing it.
 * The reducer never pauses or rewrites the session itself.
 */
export function reduceClosePrompt(prompt: ClosePrompt, action: ClosePromptAction): ClosePromptResult {
  if (action === 'request') {
    return { prompt: 'open', save: false, discard: false }
  }
  if (prompt !== 'open') {
    return { prompt: 'closed', save: false, discard: false }
  }
  if (action === 'confirm') {
    return { prompt: 'closed', save: true, discard: false }
  }
  if (action === 'discard') {
    return { prompt: 'closed', save: false, discard: true }
  }
  return { prompt: 'closed', save: false, discard: false }
}
