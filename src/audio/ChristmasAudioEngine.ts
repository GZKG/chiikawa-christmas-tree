type Voice = 'melody' | 'arp' | 'pad' | 'bass' | 'bell' | 'jingle'
type SfxName = 'chime' | 'pop' | 'star' | 'firework' | 'wish' | 'snow' | 'ui'

interface MusicEvent {
  voice: Voice
  midi: number
  durationBeats: number
  velocity: number
  pan: number
}

const BPM = 88
const BEATS_PER_BAR = 4
const STEPS_PER_BEAT = 4
const STEPS_PER_BAR = BEATS_PER_BAR * STEPS_PER_BEAT
const TOTAL_BARS = 16
const LOOP_STEPS = TOTAL_BARS * STEPS_PER_BAR

const CHORDS: number[][] = [
  [43, 55, 59, 62],
  [43, 55, 59, 62],
  [40, 52, 55, 59],
  [36, 48, 52, 55],
  [43, 55, 59, 62],
  [35, 47, 50, 54],
  [36, 48, 52, 55],
  [38, 50, 54, 57],
  [40, 52, 55, 59],
  [36, 48, 52, 55],
  [43, 55, 59, 62],
  [38, 50, 54, 57],
  [40, 52, 55, 59],
  [36, 48, 52, 55],
  [38, 50, 54, 57],
  [43, 55, 59, 62],
]

const MELODY_A = [
  'D5:1 G5:.5 A5:.5 B5:1 D6:1',
  'B5:.5 A5:.5 G5:1 E5:.5 G5:.5 A5:1',
  'B5:1.5 G5:.5 E5:1 G5:.5 B5:.5',
  'C6:1 B5:.5 G5:.5 E5:1 G5:1',
  'D5:1 G5:.5 A5:.5 B5:1 D6:1',
  'F#6:1 D6:.5 B5:.5 A5:1 B5:1',
  'C6:.5 B5:.5 A5:1 G5:1 E5:1',
  'D5:.5 E5:.5 F#5:1 A5:1 D6:.5 A5:.5',
]

const MELODY_B = [
  'E6:1 B5:.5 G5:.5 B5:1 E6:1',
  'D6:1 C6:.5 G5:.5 E5:1 G5:.5 C6:.5',
  'B5:1 D6:.5 B5:.5 G5:1 A5:.5 B5:.5',
  'A5:1 F#5:.5 A5:.5 D6:1 C6:1',
  'B5:.5 E6:.5 D6:1 B5:1 G5:1',
  'C6:.5 E6:.5 D6:1 C6:1 G5:1',
  'F#5:.5 A5:.5 D6:1 E6:1 D6:.5 C6:.5',
  'B5:1 G5:.5 B5:.5 D6:1 G6:1',
]

const NOTE_OFFSETS: Record<string, number> = {
  C: 0,
  'C#': 1,
  D: 2,
  'D#': 3,
  E: 4,
  F: 5,
  'F#': 6,
  G: 7,
  'G#': 8,
  A: 9,
  'A#': 10,
  B: 11,
}

function noteToMidi(note: string) {
  const match = /^([A-G]#?)(-?\d)$/.exec(note)
  if (!match) return 60
  const [, name, octave] = match
  return NOTE_OFFSETS[name] + (Number(octave) + 1) * 12
}

function midiToFrequency(midi: number) {
  return 440 * 2 ** ((midi - 69) / 12)
}

function buildScore() {
  const score = new Map<number, MusicEvent[]>()
  const push = (step: number, event: MusicEvent) => {
    const key = ((step % LOOP_STEPS) + LOOP_STEPS) % LOOP_STEPS
    const list = score.get(key)
    if (list) list.push(event)
    else score.set(key, [event])
  }

  const addMelody = (barOffset: number, bars: string[]) => {
    bars.forEach((bar, barIndex) => {
      let beat = 0
      for (const token of bar.trim().split(/\s+/)) {
        const [note, lengthText] = token.split(':')
        const length = Number(lengthText)
        const step = (barOffset + barIndex) * STEPS_PER_BAR + Math.round(beat * STEPS_PER_BEAT)
        push(step, {
          voice: 'melody',
          midi: noteToMidi(note),
          durationBeats: length,
          velocity: barOffset === 0 ? 0.78 : 0.84,
          pan: Math.sin((barOffset + barIndex) * 1.7 + beat) * 0.18,
        })
        beat += length
      }
    })
  }

  addMelody(0, MELODY_A)
  addMelody(8, MELODY_B)

  for (let bar = 0; bar < TOTAL_BARS; bar += 1) {
    const chord = CHORDS[bar]
    const barStep = bar * STEPS_PER_BAR
    const sectionB = bar >= 8

    push(barStep, { voice: 'pad', midi: chord[1], durationBeats: 4, velocity: 0.46, pan: -0.3 })
    push(barStep, { voice: 'pad', midi: chord[2], durationBeats: 4, velocity: 0.42, pan: 0 })
    push(barStep, { voice: 'pad', midi: chord[3], durationBeats: 4, velocity: 0.44, pan: 0.3 })
    if (sectionB) {
      push(barStep, {
        voice: 'pad',
        midi: chord[3] + 12,
        durationBeats: 4,
        velocity: 0.24,
        pan: bar % 2 === 0 ? -0.38 : 0.38,
      })
    }

    push(barStep, { voice: 'bass', midi: chord[0], durationBeats: 1.5, velocity: 0.72, pan: 0 })
    push(barStep + 8, {
      voice: 'bass',
      midi: chord[0],
      durationBeats: 1.25,
      velocity: 0.54,
      pan: 0,
    })
    if (bar % 2 === 1) {
      push(barStep + 14, {
        voice: 'bass',
        midi: chord[0] + 7,
        durationBeats: 0.45,
        velocity: 0.32,
        pan: 0,
      })
    }

    if (bar % 4 === 0 || bar === 15) {
      push(barStep, {
        voice: 'bell',
        midi: chord[0] + 12,
        durationBeats: 4,
        velocity: bar === 0 ? 0.5 : 0.38,
        pan: -0.12,
      })
    }

    const arpPattern = [0, 1, 2, 1, 2, 3, 1, 2]
    const arpNotes = [chord[1] + 12, chord[2] + 12, chord[3] + 12, chord[3] + 24]
    for (let index = 0; index < 8; index += 1) {
      if (bar === 0 && index < 2) continue
      const noteIndex = arpPattern[index]
      push(barStep + index * 2, {
        voice: 'arp',
        midi: arpNotes[noteIndex],
        durationBeats: 0.45,
        velocity: (sectionB ? 0.4 : 0.28) * (index % 2 === 0 ? 1 : 0.82),
        pan: Math.sin(index * 1.4 + bar * 0.4) * 0.42,
      })
    }

    const jinglePattern = [
      { offset: 2, velocity: 0.72, pan: -0.35 },
      { offset: 6, velocity: 0.56, pan: 0.35 },
      { offset: 10, velocity: 0.72, pan: -0.3 },
      { offset: 14, velocity: 0.58, pan: 0.3 },
      { offset: 15, velocity: 0.32, pan: 0.1 },
    ]
    for (const jingle of jinglePattern) {
      push(barStep + jingle.offset, {
        voice: 'jingle',
        midi: 0,
        durationBeats: 0.2,
        velocity: jingle.velocity * (sectionB ? 1.05 : 0.9),
        pan: jingle.pan,
      })
    }
  }

  return score
}

const SCORE = buildScore()

export class ChristmasAudioEngine {
  private context: AudioContext | null = null
  private musicMaster: GainNode | null = null
  private sfxMaster: GainNode | null = null
  private musicDry: GainNode | null = null
  private musicReverbInput: GainNode | null = null
  private sfxDry: GainNode | null = null
  private sfxReverbInput: GainNode | null = null
  private noiseBuffer: AudioBuffer | null = null
  private timer: number | null = null
  private nextStep = 0
  private nextStepTime = 0
  private unlocked = false
  private disposed = false
  private musicEnabled: boolean
  private musicVolume: number
  private sfxVolume: number

  constructor(options: { musicEnabled: boolean; musicVolume: number; sfxVolume: number }) {
    this.musicEnabled = options.musicEnabled
    this.musicVolume = options.musicVolume
    this.sfxVolume = options.sfxVolume
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange)
    }
  }

  async unlock(): Promise<boolean> {
    if (this.disposed) return false
    if (!this.context) {
      try {
        this.initialize()
      } catch {
        return false
      }
    }
    const context = this.context
    if (!context) return false

    if (context.state !== 'running') {
      const resumed = await new Promise<boolean>((resolve) => {
        const timeout = window.setTimeout(() => resolve(false), 2500)
        void Promise.resolve()
          .then(() => context.resume())
          .then(() => {
            window.clearTimeout(timeout)
            resolve(context.state === 'running')
          })
          .catch(() => {
            window.clearTimeout(timeout)
            resolve(false)
          })
      })
      if (!resumed) return false
    }
    if (this.disposed || context.state !== 'running') return false

    this.unlocked = true
    this.updateGains(true)
    if (this.timer === null) {
      this.timer = window.setInterval(() => this.scheduler(), 45)
    }
    if (this.nextStepTime === 0) {
      this.nextStepTime = context.currentTime + 0.08
    }
    this.scheduler()
    return true
  }

  setMusicEnabled(enabled: boolean) {
    this.musicEnabled = enabled
    this.updateGains()
  }

  setMusicVolume(volume: number) {
    this.musicVolume = Math.min(1, Math.max(0, volume))
    this.updateGains()
  }

  setSfxVolume(volume: number) {
    this.sfxVolume = Math.min(1, Math.max(0, volume))
    this.updateGains()
  }

  getContextState(): AudioContextState | 'uninitialized' {
    return this.context?.state ?? 'uninitialized'
  }

  playSfx(name: SfxName) {
    const context = this.context
    if (
      !context ||
      !this.unlocked ||
      context.state !== 'running' ||
      this.disposed ||
      this.sfxVolume <= 0
    ) {
      return
    }
    const time = context.currentTime + 0.012

    switch (name) {
      case 'ui':
        this.playTone('sine', 880, 640, time, 0.045, 0.035, 'sfx', 0)
        break
      case 'chime':
        this.playSfxNote(76, time, 0.09, -0.18)
        this.playSfxNote(79, time + 0.065, 0.08, 0.1)
        this.playSfxNote(83, time + 0.13, 0.075, 0.24)
        break
      case 'pop':
        this.playTone('sine', 460, 165, time, 0.14, 0.13, 'sfx', 0.05)
        this.playTone('triangle', 920, 660, time, 0.055, 0.04, 'sfx', -0.1)
        break
      case 'star':
        ;[79, 83, 86, 91, 95].forEach((midi, index) => {
          this.playSfxNote(midi, time + index * 0.055, 0.075, -0.3 + index * 0.15, 0.75)
        })
        this.playNoiseBurst(time, 0.3, 0.055, 6000, 1.4, 'bandpass', 0.1)
        break
      case 'wish':
        ;[74, 79, 83, 86, 90, 91].forEach((midi, index) => {
          this.playSfxNote(midi, time + index * 0.07, 0.08, -0.35 + index * 0.14, 0.85)
        })
        this.playTone('sine', 146.83, 293.66, time + 0.12, 0.75, 0.06, 'sfx', 0)
        break
      case 'firework':
        this.playNoiseBurst(time, 0.42, 0.09, 900, 0.9, 'lowpass', 0)
        this.playTone('sine', 96, 42, time, 0.36, 0.13, 'sfx', 0)
        this.playNoiseBurst(time + 0.12, 0.6, 0.055, 5200, 1.5, 'bandpass', 0.15)
        for (let index = 0; index < 5; index += 1) {
          this.playNoiseBurst(
            time + 0.2 + index * 0.065,
            0.08,
            0.028,
            7000,
            1.8,
            'highpass',
            index % 2 === 0 ? -0.35 : 0.35,
          )
        }
        break
      case 'snow':
        this.playNoiseBurst(time, 0.65, 0.045, 1700, 0.8, 'bandpass', -0.15)
        this.playNoiseBurst(time + 0.08, 0.55, 0.035, 2800, 0.9, 'bandpass', 0.2)
        break
    }
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange)
    }
    if (this.timer !== null) {
      window.clearInterval(this.timer)
      this.timer = null
    }
    const context = this.context
    this.context = null
    this.unlocked = false
    if (context && context.state !== 'closed') {
      void context.close().catch(() => undefined)
    }
  }

  private handleVisibilityChange = () => {
    const context = this.context
    if (!context || this.disposed) return
    if (document.visibilityState === 'hidden') {
      if (context.state === 'running') {
        void Promise.resolve()
          .then(() => context.suspend())
          .catch(() => undefined)
      }
    } else if (this.unlocked && context.state === 'suspended') {
      void Promise.resolve()
        .then(() => context.resume())
        .catch(() => undefined)
    }
  }

  private initialize() {
    if (typeof window === 'undefined') return
    const AudioContextConstructor =
      window.AudioContext ??
      (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioContextConstructor) return

    let context: AudioContext
    try {
      context = new AudioContextConstructor({ latencyHint: 'interactive' })
    } catch {
      return
    }
    this.context = context

    try {
      const compressor = context.createDynamicsCompressor()
      compressor.threshold.value = -17
      compressor.knee.value = 18
      compressor.ratio.value = 3.2
      compressor.attack.value = 0.006
      compressor.release.value = 0.24
      compressor.connect(context.destination)

      const musicMaster = context.createGain()
      const sfxMaster = context.createGain()
      musicMaster.gain.value = 0
      sfxMaster.gain.value = 0
      musicMaster.connect(compressor)
      sfxMaster.connect(compressor)
      this.musicMaster = musicMaster
      this.sfxMaster = sfxMaster

      this.musicDry = context.createGain()
      this.musicDry.gain.value = 0.9
      this.musicDry.connect(musicMaster)
      this.sfxDry = context.createGain()
      this.sfxDry.gain.value = 0.92
      this.sfxDry.connect(sfxMaster)

      const impulse = this.createReverbImpulse(context, 2.8, 2.5)

      const musicConvolver = context.createConvolver()
      musicConvolver.buffer = impulse
      const musicWet = context.createGain()
      musicWet.gain.value = 0.3
      this.musicReverbInput = context.createGain()
      this.musicReverbInput.connect(musicConvolver)
      musicConvolver.connect(musicWet)
      musicWet.connect(musicMaster)

      const sfxConvolver = context.createConvolver()
      sfxConvolver.buffer = impulse
      const sfxWet = context.createGain()
      sfxWet.gain.value = 0.22
      this.sfxReverbInput = context.createGain()
      this.sfxReverbInput.connect(sfxConvolver)
      sfxConvolver.connect(sfxWet)
      sfxWet.connect(sfxMaster)

      this.noiseBuffer = this.createNoiseBuffer(context, 2)
      this.updateGains(true)
    } catch {
      this.context = null
      this.musicMaster = null
      this.sfxMaster = null
      this.musicDry = null
      this.musicReverbInput = null
      this.sfxDry = null
      this.sfxReverbInput = null
      this.noiseBuffer = null
      if (context.state !== 'closed') {
        void context.close().catch(() => undefined)
      }
    }
  }

  private updateGains(immediate = false) {
    const context = this.context
    if (!context || !this.musicMaster || !this.sfxMaster) return
    const time = context.currentTime
    const musicTarget = this.musicEnabled
      ? Math.pow(this.musicVolume, 1.35) * 0.86
      : 0
    const sfxTarget = Math.pow(this.sfxVolume, 1.2) * 0.9

    if (immediate) {
      this.musicMaster.gain.value = musicTarget
      this.sfxMaster.gain.value = sfxTarget
    } else {
      this.musicMaster.gain.setTargetAtTime(musicTarget, time, 0.07)
      this.sfxMaster.gain.setTargetAtTime(sfxTarget, time, 0.04)
    }
  }

  private scheduler() {
    const context = this.context
    if (!context || !this.unlocked || context.state !== 'running' || this.disposed) return
    if (this.nextStepTime === 0) this.nextStepTime = context.currentTime + 0.08
    if (this.nextStepTime < context.currentTime - 0.15) {
      this.nextStepTime = context.currentTime + 0.06
    }

    const stepDuration = 60 / BPM / STEPS_PER_BEAT
    const scheduleUntil = context.currentTime + 0.24
    let guard = 0

    while (this.nextStepTime < scheduleUntil && guard < 32) {
      if (this.musicEnabled) {
        const events = SCORE.get(this.nextStep)
        if (events) {
          for (const event of events) {
            this.scheduleMusicEvent(event, this.nextStepTime, stepDuration)
          }
        }
      }
      this.nextStep = (this.nextStep + 1) % LOOP_STEPS
      this.nextStepTime += stepDuration
      guard += 1
    }
  }

  private scheduleMusicEvent(event: MusicEvent, time: number, stepDuration: number) {
    const beatDuration = stepDuration * STEPS_PER_BEAT
    const durationSeconds = event.durationBeats * beatDuration
    const frequency = midiToFrequency(event.midi)

    switch (event.voice) {
      case 'melody':
        this.playMusicBox(frequency, time, durationSeconds, event.velocity, event.pan)
        break
      case 'arp':
        this.playArp(frequency, time, event.velocity, event.pan)
        break
      case 'pad':
        this.playPad(frequency, time, durationSeconds, event.velocity, event.pan)
        break
      case 'bass':
        this.playBass(frequency, time, durationSeconds, event.velocity)
        break
      case 'bell':
        this.playTubularBell(frequency, time, event.velocity, event.pan)
        break
      case 'jingle':
        this.playSleighBell(time, event.velocity, event.pan)
        break
    }
  }

  private createVoiceOutput(route: 'music' | 'sfx', pan: number): GainNode {
    const context = this.context as AudioContext
    const input = context.createGain()
    let tail: AudioNode = input
    if (typeof context.createStereoPanner === 'function') {
      const panner = context.createStereoPanner()
      panner.pan.value = Math.min(1, Math.max(-1, pan))
      input.connect(panner)
      tail = panner
    }
    if (route === 'music') {
      if (this.musicDry) tail.connect(this.musicDry)
      if (this.musicReverbInput) tail.connect(this.musicReverbInput)
    } else {
      if (this.sfxDry) tail.connect(this.sfxDry)
      if (this.sfxReverbInput) tail.connect(this.sfxReverbInput)
    }
    return input
  }

  private schedulePluck(
    type: OscillatorType,
    frequency: number,
    time: number,
    gain: number,
    decay: number,
    destination: AudioNode,
  ) {
    const context = this.context as AudioContext
    const oscillator = context.createOscillator()
    oscillator.type = type
    oscillator.frequency.setValueAtTime(frequency, time)
    const envelope = context.createGain()
    envelope.gain.setValueAtTime(0.0001, time)
    envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), time + 0.006)
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + decay)
    oscillator.connect(envelope)
    envelope.connect(destination)
    oscillator.start(time)
    oscillator.stop(time + decay + 0.05)
  }

  private playMusicBox(
    frequency: number,
    time: number,
    durationSeconds: number,
    velocity: number,
    pan: number,
  ) {
    const output = this.createVoiceOutput('music', pan)
    const baseDecay = Math.max(0.8, durationSeconds * 1.25 + 0.35)
    this.schedulePluck('triangle', frequency, time, 0.15 * velocity, baseDecay, output)
    this.schedulePluck('sine', frequency * 2.002, time, 0.042 * velocity, baseDecay * 0.65, output)
    this.schedulePluck(
      'sine',
      frequency * 3.01,
      time + 0.004,
      0.016 * velocity,
      baseDecay * 0.42,
      output,
    )
    this.schedulePluck(
      'sine',
      frequency * 5.42,
      time + 0.002,
      0.008 * velocity,
      Math.min(0.38, baseDecay * 0.3),
      output,
    )
  }

  private playArp(frequency: number, time: number, velocity: number, pan: number) {
    const output = this.createVoiceOutput('music', pan)
    this.schedulePluck('sine', frequency, time, 0.062 * velocity, 0.55, output)
    this.schedulePluck('triangle', frequency * 2, time, 0.02 * velocity, 0.32, output)
  }

  private playPad(
    frequency: number,
    time: number,
    durationSeconds: number,
    velocity: number,
    pan: number,
  ) {
    const context = this.context as AudioContext
    const output = this.createVoiceOutput('music', pan)
    const filter = context.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(760, time)
    filter.frequency.linearRampToValueAtTime(1050, time + durationSeconds * 0.5)
    filter.Q.value = 0.45
    filter.connect(output)

    const envelope = context.createGain()
    const peak = 0.05 * velocity
    const end = time + durationSeconds
    envelope.gain.setValueAtTime(0.0001, time)
    envelope.gain.linearRampToValueAtTime(peak, time + 0.55)
    envelope.gain.setValueAtTime(peak, Math.max(time + 0.56, end - 0.35))
    envelope.gain.exponentialRampToValueAtTime(0.0001, end + 0.85)
    envelope.connect(filter)

    const triangle = context.createOscillator()
    triangle.type = 'triangle'
    triangle.frequency.setValueAtTime(frequency, time)
    triangle.detune.value = -4
    triangle.connect(envelope)

    const saw = context.createOscillator()
    saw.type = 'sawtooth'
    saw.frequency.setValueAtTime(frequency, time)
    saw.detune.value = 5
    const sawGain = context.createGain()
    sawGain.gain.value = 0.16
    saw.connect(sawGain)
    sawGain.connect(envelope)

    triangle.start(time)
    saw.start(time)
    triangle.stop(end + 0.95)
    saw.stop(end + 0.95)
  }

  private playBass(frequency: number, time: number, durationSeconds: number, velocity: number) {
    const context = this.context as AudioContext
    const output = this.createVoiceOutput('music', 0)
    const filter = context.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 240
    filter.Q.value = 0.7
    filter.connect(output)

    const envelope = context.createGain()
    const peak = 0.18 * velocity
    envelope.gain.setValueAtTime(0.0001, time)
    envelope.gain.exponentialRampToValueAtTime(peak, time + 0.035)
    envelope.gain.exponentialRampToValueAtTime(peak * 0.58, time + 0.28)
    envelope.gain.setValueAtTime(peak * 0.58, time + Math.max(0.3, durationSeconds - 0.1))
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + durationSeconds + 0.22)
    envelope.connect(filter)

    const sine = context.createOscillator()
    sine.type = 'sine'
    sine.frequency.setValueAtTime(frequency, time)
    sine.connect(envelope)

    const triangle = context.createOscillator()
    triangle.type = 'triangle'
    triangle.frequency.setValueAtTime(frequency * 2, time)
    const triangleGain = context.createGain()
    triangleGain.gain.value = 0.14
    triangle.connect(triangleGain)
    triangleGain.connect(envelope)

    sine.start(time)
    triangle.start(time)
    sine.stop(time + durationSeconds + 0.28)
    triangle.stop(time + durationSeconds + 0.28)
  }

  private playTubularBell(frequency: number, time: number, velocity: number, pan: number) {
    const output = this.createVoiceOutput('music', pan)
    const partials = [
      [1, 0.105, 2.8],
      [2.01, 0.048, 2.1],
      [2.76, 0.03, 1.55],
      [3.92, 0.018, 1.1],
      [5.4, 0.009, 0.65],
    ] as const
    for (const [ratio, gain, decay] of partials) {
      this.schedulePluck(
        'sine',
        frequency * ratio,
        time,
        gain * velocity,
        decay * (0.88 + velocity * 0.25),
        output,
      )
    }
  }

  private playSleighBell(time: number, velocity: number, pan: number) {
    const output = this.createVoiceOutput('music', pan)
    const filter = this.context!.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(5600, time)
    filter.frequency.exponentialRampToValueAtTime(7600, time + 0.1)
    filter.Q.value = 1.25
    filter.connect(output)

    const envelope = this.context!.createGain()
    const peak = 0.075 * velocity
    envelope.gain.setValueAtTime(0.0001, time)
    envelope.gain.exponentialRampToValueAtTime(peak, time + 0.004)
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + 0.14)
    envelope.connect(filter)

    for (const offset of [0, 0.052]) {
      const source = this.context!.createBufferSource()
      source.buffer = this.noiseBuffer
      source.connect(envelope)
      source.start(time + offset, Math.random() * 0.5, 0.16)
    }
  }

  private playSfxNote(
    midi: number,
    time: number,
    gain: number,
    pan: number,
    decayMultiplier = 1,
  ) {
    const frequency = midiToFrequency(midi)
    const output = this.createVoiceOutput('sfx', pan)
    this.schedulePluck('triangle', frequency, time, gain, 0.65 * decayMultiplier, output)
    this.schedulePluck(
      'sine',
      frequency * 2.005,
      time,
      gain * 0.35,
      0.42 * decayMultiplier,
      output,
    )
  }

  private playTone(
    type: OscillatorType,
    startFrequency: number,
    endFrequency: number,
    time: number,
    duration: number,
    gain: number,
    route: 'music' | 'sfx',
    pan: number,
  ) {
    const context = this.context as AudioContext
    const output = this.createVoiceOutput(route, pan)
    const oscillator = context.createOscillator()
    oscillator.type = type
    oscillator.frequency.setValueAtTime(startFrequency, time)
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), time + duration)
    const envelope = context.createGain()
    envelope.gain.setValueAtTime(0.0001, time)
    envelope.gain.exponentialRampToValueAtTime(gain, time + 0.008)
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration)
    oscillator.connect(envelope)
    envelope.connect(output)
    oscillator.start(time)
    oscillator.stop(time + duration + 0.04)
  }

  private playNoiseBurst(
    time: number,
    duration: number,
    gain: number,
    frequency: number,
    q: number,
    type: BiquadFilterType,
    pan: number,
  ) {
    const context = this.context as AudioContext
    const output = this.createVoiceOutput('sfx', pan)
    const source = context.createBufferSource()
    source.buffer = this.noiseBuffer
    const filter = context.createBiquadFilter()
    filter.type = type
    filter.frequency.setValueAtTime(frequency, time)
    filter.Q.value = q
    const envelope = context.createGain()
    envelope.gain.setValueAtTime(0.0001, time)
    envelope.gain.exponentialRampToValueAtTime(gain, time + 0.008)
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration)
    source.connect(filter)
    filter.connect(envelope)
    envelope.connect(output)
    source.start(time, Math.random() * 0.7, duration + 0.03)
  }

  private createNoiseBuffer(context: AudioContext, seconds: number) {
    const length = Math.floor(context.sampleRate * seconds)
    const buffer = context.createBuffer(1, length, context.sampleRate)
    const data = buffer.getChannelData(0)
    for (let index = 0; index < length; index += 1) {
      data[index] = Math.random() * 2 - 1
    }
    return buffer
  }

  private createReverbImpulse(context: AudioContext, seconds: number, decay: number) {
    const length = Math.floor(context.sampleRate * seconds)
    const impulse = context.createBuffer(2, length, context.sampleRate)
    for (let channel = 0; channel < 2; channel += 1) {
      const data = impulse.getChannelData(channel)
      let smoothed = 0
      for (let index = 0; index < length; index += 1) {
        const progress = index / length
        const noise = Math.random() * 2 - 1
        smoothed = smoothed * 0.22 + noise * 0.78
        data[index] = smoothed * Math.pow(1 - progress, decay) * (index < 400 ? index / 400 : 1)
      }
    }
    return impulse
  }
}

