import type { AudioConfig, BilateralTimbre } from '@/entities/pattern'

/**
 * WebAudio synthesis engine. Plain TypeScript class — not a hook.
 * Supports four modes: bilateral, binaural, drone, rhythmic.
 * Each mode can be enriched with optional layers:
 * - bilateral: panning and timbre follow the target
 * - drone: independent swells, bowl strikes and filtered air
 * - rhythmic: octave bass, pitch bend from dot Y
 *
 * AudioContext is deferred to first user gesture (init()).
 */
export class AudioEngine {
  private ctx: AudioContext | null = null
  private masterGain: GainNode | null = null
  private pannerNode: StereoPannerNode | null = null
  private oscillators: OscillatorNode[] = []
  private gains: GainNode[] = []
  private lfo: OscillatorNode | null = null
  private lfoGain: GainNode | null = null
  private volume = 0.5
  private currentMode: AudioConfig['mode'] | null = null
  private isPlaying = false
  private bellRoot = 180
  private panLevel: GainNode | null = null
  private panBaseGain = 0.095
  private panSwellGain = 0.087
  private bilateralTimbre: BilateralTimbre = 'tone'
  private bilateralFreq = 396
  private bilateralFilter: BiquadFilterNode | null = null
  private pulseHz = 0
  private pulseSpeed = 1

  private cleanupTimer: ReturnType<typeof setTimeout> | null = null
  private secondBell: ReturnType<typeof setTimeout> | null = null
  private strikes = new Set<OscillatorNode>()

  // Singing bowl
  private bowlInterval: ReturnType<typeof setInterval> | null = null
  private bowlFirstTimeout: ReturnType<typeof setTimeout> | null = null

  // Pink noise
  private noiseSource: AudioBufferSourceNode | null = null
  private noiseGain: GainNode | null = null

  // Pitch LFO for drone
  private pitchLfo: OscillatorNode | null = null
  private pitchLfoGains: GainNode[] = []

  // Pitch bend (rhythmic, Y-driven)
  private pitchBendRange = 0
  private pitchBendBaseFreq = 0

  /** Call on first user gesture (click/tap) */
  init(): void {
    if (this.ctx) return
    this.ctx = new AudioContext()
    this.masterGain = this.ctx.createGain()
    this.masterGain.gain.value = 0
    this.masterGain.connect(this.ctx.destination)
  }

  private ensureCtx(): AudioContext {
    if (!this.ctx) this.init()
    return this.ctx!
  }

  private timbre(ctx: AudioContext, overtones: number[]) {
    const spectrum = new Float32Array([0, 1, ...overtones])
    return ctx.createPeriodicWave(new Float32Array(spectrum.length), spectrum)
  }

  private voice(ctx: AudioContext, config: AudioConfig) {
    const osc = ctx.createOscillator()
    if (config.overtones?.length) osc.setPeriodicWave(this.timbre(ctx, config.overtones))
    else osc.type = config.waveform
    osc.frequency.value = config.frequency
    this.pitchBendRange = config.pitchBendRange ?? 0
    this.pitchBendBaseFreq = config.frequency
    return osc
  }

  // ── Mode starters ─────────────────────────────────────

  startBilateral(config: AudioConfig): void {
    this.stopNodes()
    const ctx = this.ensureCtx()
    this.currentMode = 'bilateral'
    const timbre: BilateralTimbre = config.bilateralTimbre ?? 'tone'
    this.bilateralTimbre = timbre
    this.bilateralFreq = config.frequency
    const detune = config.bilateralDetune ?? 0

    this.pannerNode = ctx.createStereoPanner()
    this.pannerNode.pan.value = 0
    this.pannerNode.connect(this.masterGain!)

    if (timbre === 'silk') {
      const gain = ctx.createGain()
      this.panBaseGain = 0.16
      this.panSwellGain = 0.15
      gain.gain.value = this.panBaseGain
      this.panLevel = gain
      gain.connect(this.pannerNode)

      let target: AudioNode = gain
      if (typeof ctx.createBiquadFilter === 'function') {
        const filter = ctx.createBiquadFilter()
        filter.type = 'lowpass'
        filter.frequency.value = 520
        filter.Q.value = 0.9
        filter.connect(gain)
        this.bilateralFilter = filter
        target = filter
      }
      this.startPinkNoise(ctx, 1, target)
      this.gains.push(gain)
    } else if (timbre === 'bowl') {
      // Ultra-soft centered breath floor; distinct crystal chimes fire on each L/R edge turn.
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.value = config.frequency * 0.5
      const gain = ctx.createGain()
      this.panBaseGain = 0.018
      this.panSwellGain = 0.012
      gain.gain.value = this.panBaseGain
      this.panLevel = gain

      osc.connect(gain)
      gain.connect(this.pannerNode)
      osc.start()
      this.oscillators.push(osc)
      this.gains.push(gain)
    } else if (detune > 0) {
      // Dual oscillators with ±detune for richer bilateral tone
      const oscA = ctx.createOscillator()
      oscA.type = config.waveform
      oscA.frequency.value = config.frequency - detune

      const oscB = ctx.createOscillator()
      oscB.type = config.waveform
      oscB.frequency.value = config.frequency + detune

      const gainA = ctx.createGain()
      gainA.gain.value = 0.24

      const gainB = ctx.createGain()
      gainB.gain.value = 0.24

      oscA.connect(gainA)
      gainA.connect(this.pannerNode)
      oscB.connect(gainB)
      gainB.connect(this.pannerNode)

      oscA.start()
      oscB.start()
      this.oscillators.push(oscA, oscB)
      this.gains.push(gainA, gainB)
    } else {
      const osc = this.voice(ctx, config)
      const gain = ctx.createGain()
      this.panBaseGain = 0.095
      this.panSwellGain = 0.087
      gain.gain.value = this.panBaseGain
      this.panLevel = gain

      osc.connect(gain)
      gain.connect(this.pannerNode)

      osc.start()
      this.oscillators.push(osc)
      this.gains.push(gain)
    }

    this.fadeIn()
  }

  startBinaural(config: AudioConfig): void {
    this.stopNodes()
    const ctx = this.ensureCtx()
    this.currentMode = 'binaural'
    const delta = config.binauralDelta ?? 4

    // Left oscillator
    const oscL = ctx.createOscillator()
    oscL.type = config.waveform
    oscL.frequency.value = config.frequency

    const panL = ctx.createStereoPanner()
    panL.pan.value = -1

    const gainL = ctx.createGain()
    gainL.gain.value = config.pinkNoise ? 0.075 : 0.115

    oscL.connect(gainL)
    gainL.connect(panL)
    panL.connect(this.masterGain!)

    // Right oscillator (frequency + delta)
    const oscR = ctx.createOscillator()
    oscR.type = config.waveform
    oscR.frequency.value = config.frequency + delta

    const panR = ctx.createStereoPanner()
    panR.pan.value = 1

    const gainR = ctx.createGain()
    gainR.gain.value = gainL.gain.value

    oscR.connect(gainR)
    gainR.connect(panR)
    panR.connect(this.masterGain!)

    oscL.start()
    oscR.start()
    this.oscillators.push(oscL, oscR)
    this.gains.push(gainL, gainR)
    if (config.pinkNoise) this.startPinkNoise(ctx, config.pinkNoise)
    this.fadeIn(1.6)
  }

  startDrone(config: AudioConfig): void {
    this.stopNodes()
    const ctx = this.ensureCtx()
    this.currentMode = 'drone'
    const intervals = config.droneIntervals ?? [1, 1.5, 2, 0.5]
    const string = config.overtones && this.timbre(ctx, config.overtones)

    // Modulate the summed voices before the volume envelope. An LFO on
    // masterGain adds to zero even when muted or paused.
    const voices = ctx.createGain()
    voices.gain.value = config.droneLevels ? 0.13 : 0.5 / intervals.length
    voices.connect(this.masterGain!)

    for (let i = 0; i < intervals.length; i++) {
      const osc = ctx.createOscillator()
      if (string && intervals[i] <= 1.5) osc.setPeriodicWave(string)
      else osc.type = 'sine'
      osc.frequency.value = config.frequency * intervals[i]

      const gain = ctx.createGain()
      gain.gain.value = config.droneLevels?.[i] ?? (intervals[i] < 1 ? 0.3 : 0.7)

      osc.connect(gain)
      // Keep the bass centred. Separate the upper voices a little in stereo.
      if (config.droneLevels && intervals[i] > 1) {
        const pan = ctx.createStereoPanner()
        pan.pan.value = i % 2 ? -.28 : .28
        gain.connect(pan)
        pan.connect(voices)
      } else {
        gain.connect(voices)
      }

      osc.start()
      this.oscillators.push(osc)
      this.gains.push(gain)
    }

    this.gains.push(voices)

    // Keep the pitch ratios locked. The individual strings take turns
    // swelling instead of sweeping all their pitches together.
    if (config.pitchLFO) this.startPitchLFO(ctx, config.pitchLFO)
    if (config.droneLevels) {
      const periods = [17.3, 11.9, 8.3, 22.1, 13.7]
      intervals.forEach((_, i) => {
        const swell = ctx.createOscillator()
        const amount = ctx.createGain()
        const voice = this.gains[i]
        swell.frequency.value = 1 / periods[i % periods.length]
        amount.gain.value = voice.gain.value * (i === 0 ? .54 : i % 2 ? -.65 : .72)
        swell.connect(amount)
        amount.connect(voice.gain)
        swell.start()
        this.oscillators.push(swell)
        this.gains.push(amount)
      })
    }

    // Very slow movement of the whole chord.
    this.lfo = ctx.createOscillator()
    this.lfo.type = 'sine'
    this.lfo.frequency.value = 0.052

    this.lfoGain = ctx.createGain()
    this.lfoGain.gain.value = voices.gain.value * 0.15

    this.lfo.connect(this.lfoGain)
    this.lfoGain.connect(voices.gain)
    this.lfo.start()

    // Pink noise layer
    if (config.pinkNoise && config.pinkNoise > 0) {
      this.startPinkNoise(ctx, config.pinkNoise)
    }

    // Singing bowl periodic strikes
    if (config.singingBowlInterval && config.singingBowlInterval > 0) {
      this.startSingingBowl(ctx, config.frequency, config.singingBowlInterval)
    }

    this.fadeIn(1.85)
  }

  startRhythmic(config: AudioConfig): void {
    this.stopNodes()
    const ctx = this.ensureCtx()
    this.currentMode = 'rhythmic'
    const bpm = config.rhythmBPM ?? 60
    this.pulseHz = bpm / 60
    const osc = this.voice(ctx, config)

    const oscGain = ctx.createGain()
    oscGain.gain.value = 0.12

    // Amplitude modulation LFO for rhythmic pulsing
    this.lfo = ctx.createOscillator()
    this.lfo.type = 'sine'
    this.lfo.frequency.value = this.pulseHz

    this.lfoGain = ctx.createGain()
    this.lfoGain.gain.value = 0.045

    this.lfo.connect(this.lfoGain)
    this.lfoGain.connect(oscGain.gain)

    osc.connect(oscGain)
    oscGain.connect(this.masterGain!)

    osc.start()
    this.lfo.start()
    this.oscillators.push(osc)
    this.gains.push(oscGain)

    // Sub-bass oscillator
    if (config.subBass && config.subBass > 0) {
      const sub = ctx.createOscillator()
      sub.type = 'sine'
      sub.frequency.value = config.subBass

      const subGain = ctx.createGain()
      subGain.gain.value = 0.055

      sub.connect(subGain)
      subGain.connect(this.masterGain!)
      sub.start()
      this.oscillators.push(sub)
      this.gains.push(subGain)
    }

    this.fadeIn(.8)
  }

  /** Start the correct mode based on config. Call from a user gesture context! */
  start(config: AudioConfig, bellsOnly = false): void {
    const ctx = this.ensureCtx()
    // Resume suspended context (browser autoplay policy)
    if (ctx.state === 'suspended') {
      void ctx.resume()
    }

    this.bellRoot = config.frequency
    if (bellsOnly) {
      this.stopNodes()
      this.isPlaying = true
      this.fadeIn()
      return
    }
    switch (config.mode) {
      case 'bilateral':
        this.startBilateral(config)
        break
      case 'binaural':
        this.startBinaural(config)
        break
      case 'drone':
        this.startDrone(config)
        break
      case 'rhythmic':
        this.startRhythmic(config)
        break
    }
    this.isPlaying = true
  }

  // ── Pan control (bilateral mode only) ─────────────────

  /** Set stereo pan. value: -1 (left) to 1 (right). Smooth ramp. */
  setPan(value: number): void {
    if (!this.pannerNode || !this.ctx || this.currentMode !== 'bilateral') return
    const pan = Math.max(-1, Math.min(1, value))
    this.ramp(this.pannerNode.pan, pan, 0.035)
    if (this.panLevel) this.ramp(this.panLevel.gain, this.panBaseGain + this.panSwellGain * Math.abs(pan), .045)
  }

  /**
   * Fires a panned crystal-bowl chime on each left/right turn when bilateralTimbre === 'bowl'.
   * No-op for other modes or timbres so callers can invoke unconditionally on edge reversals.
   */
  triggerBilateralEdge(side: 'left' | 'right' | 'top' | 'bottom' | number): void {
    if (!this.ctx || !this.masterGain || this.currentMode !== 'bilateral' || this.bilateralTimbre !== 'bowl') return
    const pan = typeof side === 'number'
      ? Math.max(-1, Math.min(1, side))
      : side === 'left' ? -0.92 : side === 'right' ? 0.92 : 0
    this.strikeCrystalChime(this.ctx, this.bilateralFreq, pan)
  }

  private strikeCrystalChime(ctx: AudioContext, baseFreq: number, panValue: number): void {
    const panner = ctx.createStereoPanner()
    panner.pan.value = panValue
    panner.connect(this.masterGain!)

    // Crystal bowl harmonic profile: warm fundamental + luminous octave + airy shimmer
    const partials = [1.0, 2.0, 3.01, 4.18]
    const weights = [0.16, 0.055, 0.022, 0.009]
    const decays = [1.45, 1.05, 0.72, 0.45]
    const now = ctx.currentTime

    for (let i = 0; i < partials.length; i++) {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.value = baseFreq * partials[i]

      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0, now)
      gain.gain.linearRampToValueAtTime(weights[i], now + 0.018)
      gain.gain.exponentialRampToValueAtTime(0.0005, now + decays[i])

      osc.connect(gain)
      gain.connect(panner)

      this.strikes.add(osc)
      osc.onended = () => {
        this.strikes.delete(osc)
        if (i === 0) panner.disconnect()
      }
      osc.start(now)
      osc.stop(now + decays[i] + 0.05)
    }
  }

  setPulseSpeed(multiplier: number) {
    if (!this.lfo || !this.pulseHz || Math.abs(multiplier - this.pulseSpeed) < .001) return
    this.pulseSpeed = multiplier
    this.ramp(this.lfo.frequency, this.pulseHz * multiplier, .08)
  }

  /** Set pitch bend from normalized Y. value: -1 (top) to 1 (bottom). */
  setPitchBend(normalizedY: number): void {
    if (this.pitchBendRange <= 0 || !this.ctx) return
    // Canvas Y increases downwards.
    const osc = this.oscillators[0]
    if (!osc) return
    const offset = -normalizedY * this.pitchBendRange
    this.ramp(osc.frequency, this.pitchBendBaseFreq + offset, 0.05)
  }

  // ── Volume control ────────────────────────────────────

  private ramp(param: AudioParam, target: number, seconds: number) {
    if (!this.ctx) return
    const now = this.ctx.currentTime
    // A new frame can arrive before the last ramp has finished.
    const current = param.value
    param.cancelScheduledValues(now)
    param.setValueAtTime(current, now)
    param.linearRampToValueAtTime(target, now + seconds)
  }

  setVolume(value: number): void {
    this.volume = Math.max(0, Math.min(1, value))
    if (!this.masterGain || !this.ctx || !this.isPlaying) return
    this.ramp(this.masterGain.gain, this.volume, 0.05)
  }

  getVolume(): number {
    return this.volume
  }

  // ── Lifecycle ─────────────────────────────────────────

  /**
   * Calls back when the system takes the sound away from a running context:
   * a phone call, another app, a locked screen. Returns an unsubscribe function.
   */
  onInterrupted(callback: () => void): () => void {
    const ctx = this.ensureCtx()
    // A new context starts suspended until the browser lets it play.
    let wasRunning = ctx.state === 'running'
    const check = () => {
      if (ctx.state === 'running') wasRunning = true
      else if (wasRunning) callback()
    }
    ctx.addEventListener('statechange', check)
    return () => ctx.removeEventListener('statechange', check)
  }

  pause(): void {
    if (!this.masterGain || !this.ctx) return
    this.isPlaying = false
    this.ramp(this.masterGain.gain, 0, 0.1)
  }

  resume(): void {
    if (!this.masterGain || !this.ctx) return
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume()
    }
    this.isPlaying = true
    this.ramp(this.masterGain.gain, this.volume, 0.1)
  }

  /** The volume reaches zero before the nodes are stopped, so there is no click. */
  stop(fadeSeconds = 0.3): void {
    if (!this.masterGain || !this.ctx) return
    this.isPlaying = false
    this.ramp(this.masterGain.gain, 0, fadeSeconds)

    if (this.cleanupTimer !== null) clearTimeout(this.cleanupTimer)
    this.cleanupTimer = setTimeout(() => this.stopNodes(), fadeSeconds * 1000 + 50)
  }

  destroy(): void {
    this.stopNodes()
    if (this.ctx) {
      void this.ctx.close()
      this.ctx = null
      this.masterGain = null
    }
  }

  // ── Audio layers ────────────────────────────────────────

  /**
   * Singing bowl: inharmonic partials with exponential decay.
   * Strikes once immediately, then repeats at the given interval.
   */
  private startSingingBowl(_ctx: AudioContext, baseFreq: number, intervalMs: number): void {
    // First strike delayed 5s to let the drone establish,
    // then repeat at intervalMs after that
    const firstStrikeDelay = 5000
    this.bowlFirstTimeout = setTimeout(() => {
      if (this.isPlaying && this.ctx) {
        this.strikeBowl(this.ctx, baseFreq)
      }
      this.bowlInterval = setInterval(() => {
        if (this.isPlaying && this.ctx) {
          this.strikeBowl(this.ctx, baseFreq)
        }
      }, intervalMs)
    }, firstStrikeDelay)
  }

  /** Single singing bowl strike: 5 inharmonic partials with decay */
  private strikeBowl(ctx: AudioContext, baseFreq: number): void {
    // Inharmonic partial ratios characteristic of Tibetan singing bowls
    const partials = [1.0, 2.71, 5.04, 8.09, 11.65]
    const now = ctx.currentTime

    for (let i = 0; i < partials.length; i++) {
      const freq = baseFreq * partials[i]
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.value = freq
      // Characteristic frequency drift (wobble)
      osc.frequency.linearRampToValueAtTime(
        freq * (1 + (Math.random() - 0.5) * 0.003),
        now + 3,
      )

      const gain = ctx.createGain()
      // Higher partials start quieter and decay faster
      const startGain = 0.058 / (1 + i * 1.4)
      const decayTime = 5 / (1 + i * 0.5)
      gain.gain.setValueAtTime(0, now)
      gain.gain.linearRampToValueAtTime(startGain, now + 0.065)
      gain.gain.exponentialRampToValueAtTime(0.001, now + decayTime)

      osc.connect(gain)
      gain.connect(this.masterGain!)

      this.strikes.add(osc)
      osc.onended = () => { this.strikes.delete(osc) }
      osc.start(now)
      osc.stop(now + decayTime + 0.1)
    }
  }

  /** Pink noise generated via Paul Kellet's algorithm, looped buffer */
  private startPinkNoise(ctx: AudioContext, level: number, destination: AudioNode = this.masterGain!): void {
    const bufferSize = ctx.sampleRate * 6
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const data = buffer.getChannelData(0)

    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0
    // Round off the hiss and crossfade the join to avoid a click every loop.
    const crossfade = Math.floor(ctx.sampleRate * .12)
    const cutoff = 1 - Math.exp(-2 * Math.PI * 1050 / ctx.sampleRate)
    let air = 0
    for (let i = 0; i < bufferSize + crossfade; i++) {
      const white = Math.random() * 2 - 1
      b0 = 0.99886 * b0 + white * 0.0555179
      b1 = 0.99332 * b1 + white * 0.0750759
      b2 = 0.96900 * b2 + white * 0.1538520
      b3 = 0.86650 * b3 + white * 0.3104856
      b4 = 0.55000 * b4 + white * 0.5329522
      b5 = -0.7616 * b5 - white * 0.0168980
      const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11
      air += (pink - air) * cutoff
      if (i < bufferSize) data[i] = air
      else {
        const j = i - bufferSize
        data[j] = air + (data[j] - air) * j / crossfade
      }
      b6 = white * 0.115926
    }

    this.noiseSource = ctx.createBufferSource()
    this.noiseSource.buffer = buffer
    this.noiseSource.loop = true

    this.noiseGain = ctx.createGain()
    this.noiseGain.gain.value = level

    this.noiseSource.connect(this.noiseGain)
    this.noiseGain.connect(destination)
    this.noiseSource.start()
  }

  /** Slow pitch modulation on all current drone oscillators */
  private startPitchLFO(ctx: AudioContext, rangeHz: number): void {
    this.pitchLfo = ctx.createOscillator()
    this.pitchLfo.type = 'sine'
    this.pitchLfo.frequency.value = 0.07 // ~4s per wobble cycle

    for (const osc of this.oscillators) {
      const lfoGain = ctx.createGain()
      lfoGain.gain.value = rangeHz
      this.pitchLfo.connect(lfoGain)
      lfoGain.connect(osc.frequency)
      this.pitchLfoGains.push(lfoGain)
    }

    this.pitchLfo.start()
  }

  // ── Phase transition bell ─────────────────────────────

  /**
   * Bell-like strike for eyes-closed phase transitions.
   * Distinct timbre from Sama periodic bowl: brighter, shorter decay,
   * different partial ratios (harmonic bell vs inharmonic bowl).
   *
   * 'close' = single warm strike (signal to close eyes)
   * 'open'  = two brighter strikes 400ms apart (signal to open eyes)
   */
  strikePhaseTransition(type: 'close' | 'open'): void {
    const ctx = this.ctx
    if (!ctx || !this.masterGain) return

    // Bell level is independent of this.volume because masterGain already applies it.
    // Leave headroom for simultaneous partials and the sustained chord.
    if (this.secondBell !== null) clearTimeout(this.secondBell)
    if (type === 'close') {
      this.strikeBell(ctx, this.bellRoot * 2, 0.09)
    } else {
      this.strikeBell(ctx, this.bellRoot * 3, 0.065)
      this.secondBell = setTimeout(() => {
        this.secondBell = null
        if (this.ctx) this.strikeBell(this.ctx, this.bellRoot * 3, 0.045)
      }, 400)
    }
  }

  /**
   * Single bell strike: harmonic partials with slow decay.
   * Rich, resonant meditation bell that cuts through drone textures.
   */
  private strikeBell(ctx: AudioContext, baseFreq: number, level: number): void {
    const partials = [1.0, 2.0, 3.0, 4.24, 5.41]
    const gains =    [1.0, 0.36, 0.14, 0.062, 0.027]
    const decays =   [6.0, 4.5, 3.0, 2.0,  1.5]
    const now = ctx.currentTime

    for (let i = 0; i < partials.length; i++) {
      const freq = baseFreq * partials[i]
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.value = freq

      const gain = ctx.createGain()
      const startGain = level * gains[i]
      gain.gain.setValueAtTime(0, now)
      gain.gain.linearRampToValueAtTime(startGain, now + 0.055)
      gain.gain.exponentialRampToValueAtTime(0.00005, now + decays[i])

      osc.connect(gain)
      gain.connect(this.masterGain!)

      this.strikes.add(osc)
      osc.onended = () => { this.strikes.delete(osc) }
      osc.start(now)
      osc.stop(now + decays[i] + 0.1)
    }
  }

  // ── Internal ──────────────────────────────────────────

  private fadeIn(duration = .55): void {
    if (!this.masterGain || !this.ctx) return
    const now = this.ctx.currentTime
    this.masterGain.gain.cancelScheduledValues(now)
    this.masterGain.gain.setValueAtTime(0, now)
    this.masterGain.gain.linearRampToValueAtTime(this.volume, now + duration)
  }

  private stopNodes(): void {
    if (this.cleanupTimer !== null) clearTimeout(this.cleanupTimer)
    if (this.secondBell !== null) clearTimeout(this.secondBell)
    this.cleanupTimer = null
    this.secondBell = null
    for (const strike of this.strikes) {
      strike.stop()
      strike.disconnect()
    }
    this.strikes.clear()

    // Singing bowl interval + first strike timeout
    if (this.bowlFirstTimeout !== null) {
      clearTimeout(this.bowlFirstTimeout)
      this.bowlFirstTimeout = null
    }
    if (this.bowlInterval !== null) {
      clearInterval(this.bowlInterval)
      this.bowlInterval = null
    }

    // Pink noise
    if (this.noiseSource) {
      try { this.noiseSource.stop() } catch { /* already stopped */ }
      this.noiseSource.disconnect()
      this.noiseSource = null
    }
    if (this.noiseGain) {
      this.noiseGain.disconnect()
      this.noiseGain = null
    }

    // Pitch LFO
    if (this.pitchLfo) {
      try { this.pitchLfo.stop() } catch { /* already stopped */ }
      this.pitchLfo.disconnect()
      this.pitchLfo = null
    }
    for (const g of this.pitchLfoGains) {
      g.disconnect()
    }
    this.pitchLfoGains = []

    // Reset pitch bend
    this.pitchBendRange = 0
    this.pitchBendBaseFreq = 0
    this.panLevel = null
    this.pulseHz = 0
    this.pulseSpeed = 1

    // Core oscillators and gains
    for (const osc of this.oscillators) {
      try { osc.stop() } catch { /* already stopped */ }
      osc.disconnect()
    }
    for (const gain of this.gains) {
      gain.disconnect()
    }
    if (this.lfo) {
      try { this.lfo.stop() } catch { /* already stopped */ }
      this.lfo.disconnect()
      this.lfo = null
    }
    if (this.lfoGain) {
      this.lfoGain.disconnect()
      this.lfoGain = null
    }
    if (this.bilateralFilter) {
      this.bilateralFilter.disconnect()
      this.bilateralFilter = null
    }
    if (this.pannerNode) {
      this.pannerNode.disconnect()
      this.pannerNode = null
    }
    this.oscillators = []
    this.gains = []
    this.currentMode = null
    this.bilateralTimbre = 'tone'
    this.panBaseGain = 0.095
    this.panSwellGain = 0.087
  }
}
