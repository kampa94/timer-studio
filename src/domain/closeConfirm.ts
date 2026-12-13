/** Shown when Chiudi is pressed during a running or paused session. */
export const CLOSE_CONFIRM_QUESTION = 'Sei sicuro di voler terminare la sessione?'
export const CLOSE_CONFIRM_CANCEL = 'Annulla'
export const CLOSE_CONFIRM_ACCEPT = 'Termina e salva'

export type ClosePrompt = 'closed' | 'open'

export type ClosePromptAction = 'request' | 'cancel' | 'confirm' | 'escape' | 'backdrop'

export interface ClosePromptResult {
  prompt: ClosePrompt
  /** True only after an explicit confirm. Dismiss paths never save or stop the clock. */
  save: boolean
}

/**
 * Chiudi opens a confirmation. Annulla, Escape and the backdrop close it
 * without saving. Only confirm asks the timer to close and save.
 * The reducer never pauses or rewrites the session itself.
 */
export function reduceClosePrompt(prompt: ClosePrompt, action: ClosePromptAction): ClosePromptResult {
  if (action === 'request') {
    return { prompt: 'open', save: false }
  }
  if (prompt !== 'open' || action !== 'confirm') {
    return { prompt: 'closed', save: false }
  }
  return { prompt: 'closed', save: true }
}
