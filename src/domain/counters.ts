import type { SessionPhase } from './types'

export type CounterTarget = 'study' | 'pause'
export type CounterAction = 'start' | 'pause' | 'resume' | 'ignore'

const STUDY_NAME = 'Tempo sul pezzo'
const PAUSE_NAME = 'Tempo cazzeggio'

/** What a tap on a counter does. The counter already in progress never switches. */
export function counterAction(phase: SessionPhase, target: CounterTarget): CounterAction {
  if (phase === 'idle') return target === 'study' ? 'start' : 'ignore'
  if (phase === 'study') return target === 'pause' ? 'pause' : 'ignore'
  return target === 'study' ? 'resume' : 'ignore'
}

/** Short Italian affordance for a counter that can be tapped. Active counters have none. */
export function counterCue(phase: SessionPhase, target: CounterTarget): string | null {
  if (phase === 'idle' && target === 'study') return 'Tocca per iniziare'
  if (phase === 'study' && target === 'pause') return 'Tocca per la pausetta'
  if (phase === 'pause' && target === 'study') return 'Tocca per riprendere'
  return null
}

export function counterAriaLabel(phase: SessionPhase, target: CounterTarget): string {
  const name = target === 'study' ? STUDY_NAME : PAUSE_NAME
  if (phase === target) return `${name}, in corso`
  const cue = counterCue(phase, target)
  if (cue) return `${name}. ${cue}`
  if (phase === 'idle' && target === 'pause') return `${name}. Disponibile dopo l'avvio`
  return name
}

export interface CounterCardModel {
  action: CounterAction
  interactive: boolean
  cue: string | null
  ariaLabel: string
  pressed: boolean
}

export function counterCardState(phase: SessionPhase, target: CounterTarget): CounterCardModel {
  const action = counterAction(phase, target)
  return {
    action,
    interactive: action !== 'ignore',
    cue: counterCue(phase, target),
    ariaLabel: counterAriaLabel(phase, target),
    pressed: phase === target,
  }
}
