interface PartialTone {
  frequency: number
  gain: number
  decay: number
}

const partials: PartialTone[] = [
  { frequency: 659.25, gain: 0.2, decay: 1.8 },
  { frequency: 987.77, gain: 0.1, decay: 1.45 },
  { frequency: 1318.51, gain: 0.06, decay: 1.15 },
  { frequency: 1975.53, gain: 0.03, decay: 0.8 },
]

let context: AudioContext | null = null
let pending = false
let installed = false

function audioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctx = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctx) return null
  context ??= new Ctx()
  return context
}

function strike(audio: AudioContext, when: number, scale: number, tones: PartialTone[]): void {
  const master = audio.createGain()
  master.gain.setValueAtTime(0.85, when)
  master.connect(audio.destination)

  for (const tone of tones) {
    const oscillator = audio.createOscillator()
    const gain = audio.createGain()
    oscillator.type = 'sine'
    oscillator.frequency.setValueAtTime(tone.frequency, when)
    oscillator.frequency.exponentialRampToValueAtTime(tone.frequency * 0.992, when + tone.decay)
    gain.gain.setValueAtTime(0.0001, when)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, tone.gain * scale), when + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, when + tone.decay)
    oscillator.connect(gain)
    gain.connect(master)
    oscillator.start(when)
    oscillator.stop(when + tone.decay + 0.05)
  }
}

function flush(): void {
  if (!pending || !context || context.state !== 'running') return
  pending = false
  try {
    const start = context.currentTime
    strike(context, start, 1, partials)
    strike(context, start + 0.18, 0.62, partials.slice(0, 3))
  } catch {
    pending = false
  }
}

/** Call from a click or key press so later chimes are allowed to play. */
export function unlockAudio(): void {
  const audio = audioContext()
  if (!audio) return
  if (audio.state === 'suspended') {
    void audio.resume().then(flush).catch(() => undefined)
    return
  }
  flush()
}

export function playBell(): void {
  pending = true
  unlockAudio()
}

/** A short, quieter two-note chime for the presence check. It does not strike the goal bell. */
export function playCheckInChime(): void {
  const audio = audioContext()
  if (!audio) return
  const start = () => {
    if (audio.state !== 'running') return
    try {
      const when = audio.currentTime
      strike(audio, when, 0.5, [{ frequency: 523.25, gain: 0.11, decay: 0.48 }])
      strike(audio, when + 0.13, 0.38, [{ frequency: 783.99, gain: 0.08, decay: 0.62 }])
    } catch {
      // A closed audio context should not block the check-in.
    }
  }
  if (audio.state === 'suspended') {
    void audio.resume().then(start).catch(() => undefined)
    return
  }
  start()
}

export function installAudioUnlock(): void {
  if (installed || typeof window === 'undefined') return
  installed = true
  const unlock = () => unlockAudio()
  window.addEventListener('pointerdown', unlock, { capture: true })
  window.addEventListener('keydown', unlock, { capture: true })
}
