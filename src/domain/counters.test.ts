import { describe, expect, it } from 'vitest'
import { counterAction, counterCardState, counterCue } from './counters'

describe('clickable counters', () => {
  it('starts the session from idle only when the study counter is tapped', () => {
    expect(counterAction('idle', 'study')).toBe('start')
    expect(counterAction('idle', 'pause')).toBe('ignore')
    expect(counterCue('idle', 'study')).toBe('Tocca per iniziare')
    expect(counterCue('idle', 'pause')).toBeNull()

    const study = counterCardState('idle', 'study')
    const pause = counterCardState('idle', 'pause')
    expect(study.interactive).toBe(true)
    expect(study.pressed).toBe(false)
    expect(study.ariaLabel).toBe('Tempo sul pezzo. Tocca per iniziare')
    expect(pause.interactive).toBe(false)
    expect(pause.pressed).toBe(false)
    expect(pause.ariaLabel).toBe("Tempo cazzeggio. Disponibile dopo l'avvio")
  })

  it('ignores the active counter and switches only from the inactive one', () => {
    expect(counterAction('study', 'study')).toBe('ignore')
    expect(counterAction('study', 'pause')).toBe('pause')
    expect(counterAction('pause', 'pause')).toBe('ignore')
    expect(counterAction('pause', 'study')).toBe('resume')

    const studying = counterCardState('study', 'study')
    const pauseWhileStudying = counterCardState('study', 'pause')
    expect(studying.pressed).toBe(true)
    expect(studying.interactive).toBe(false)
    expect(studying.cue).toBeNull()
    expect(studying.ariaLabel).toBe('Tempo sul pezzo, in corso')
    expect(pauseWhileStudying.interactive).toBe(true)
    expect(pauseWhileStudying.pressed).toBe(false)
    expect(pauseWhileStudying.cue).toBe('Tocca per la pausetta')

    const paused = counterCardState('pause', 'pause')
    const studyWhilePaused = counterCardState('pause', 'study')
    expect(paused.pressed).toBe(true)
    expect(paused.interactive).toBe(false)
    expect(paused.ariaLabel).toBe('Tempo cazzeggio, in corso')
    expect(studyWhilePaused.interactive).toBe(true)
    expect(studyWhilePaused.cue).toBe('Tocca per riprendere')
    expect(studyWhilePaused.ariaLabel).toBe('Tempo sul pezzo. Tocca per riprendere')
  })
})
