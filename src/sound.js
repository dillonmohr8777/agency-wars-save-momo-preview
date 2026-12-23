import { revs } from './fleet.js'
import { districtOf, random } from './city.js'
import { Score, cueFor } from './score.js'
import { Voice } from './voice.js'
import { announcer } from './calls.js'

// Original sixteen-step arrangements. The last three voices in each chord
// move in close position so a change of harmony doesn't jump an octave.
const stations = [
  {
    // WMOM, electric keys and a syncopated bass line
    bpm: 94,
    swing: 0.08,
    chords: [
      [38, 57, 61, 64],
      [33, 55, 59, 64],
      [35, 54, 57, 62],
      [31, 54, 59, 62],
    ],
    bass: [0, 3, 6, 10, 14],
    kick: [0, 6, 10],
    keys: [0, 7, 12],
    melody: [
      [69, 76, 73, 71],
      [69, 67, 64, 0],
      [66, 69, 74, 73],
      [71, 69, 66, 0],
    ],
    reply: [
      [66, 0, 69, 73],
      [71, 76, 79, 76],
      [74, 0, 78, 76],
      [71, 69, 67, 62],
    ],
  },
  {
    // Night Train, straight four-to-the-floor with an offbeat pulse
    bpm: 118,
    swing: 0,
    chords: [
      [33, 55, 60, 64],
      [29, 57, 60, 64],
      [36, 55, 59, 64],
      [31, 55, 59, 62],
    ],
    bass: [2, 6, 9, 10, 14],
    kick: [0, 4, 8, 12],
    keys: [2, 10, 15],
    melody: [
      [69, 72, 76, 79],
      [77, 76, 72, 0],
      [67, 72, 76, 74],
      [71, 74, 79, 0],
    ],
    reply: [
      [64, 69, 72, 0],
      [69, 72, 77, 76],
      [79, 76, 72, 71],
      [74, 71, 67, 0],
    ],
  },
  {
    // Lo-fi Pier, half-time brushes and long suspended voicings
    bpm: 74,
    swing: 0.15,
    chords: [
      [29, 57, 60, 64],
      [28, 55, 59, 62],
      [26, 53, 57, 60],
      [31, 53, 57, 60],
    ],
    bass: [0, 7, 11],
    kick: [0, 11],
    keys: [0, 10],
    melody: [
      [72, 76, 79, 0],
      [74, 71, 67, 0],
      [65, 69, 72, 76],
      [74, 69, 0, 0],
    ],
    reply: [
      [64, 65, 69, 0],
      [67, 71, 0, 74],
      [69, 72, 77, 76],
      [74, 0, 69, 67],
    ],
  },
]
// Body resonance, contact noise centre, decay and the direction of the swing.
// A kick cuts across a wider stereo arc than a jab, even from the same point.
const strikes = {
  Jab: [206, 3760, 0.12, -0.17],
  Cross: [165, 2530, 0.18, 0.24],
  Hook: [136, 1890, 0.23, -0.52],
  Uppercut: [154, 2180, 0.26, 0.19],
  SkyKick: [168, 3460, 0.24, -0.44],
  Meteor: [98, 1440, 0.37, 0.32],
  Roundhouse: [122, 2870, 0.31, 0.78],
  Rush: [188, 3050, 0.14, 0.35],
  Counter: [159, 2700, 0.21, 0.23],
  Breaker: [113, 1690, 0.32, -0.29],
  Parry: [242, 4010, 0.17, -0.23],
  Slip: [172, 2380, 0.19, 0.61],
  Nova: [106, 3060, 0.42, 0.55],
  Hurt: [121, 1020, 0.27, -0.13],
  KO: [94, 1830, 0.39, 0.17],
}
const [meteor, reversal, overdrive, broken, perfect, launch] = announcer.moves
const calls = {
  Meteor: meteor,
  Counter: reversal,
  Nova: overdrive,
  Breaker: broken,
  Parry: perfect,
  Uppercut: launch,
}
const rings = [
  {
    bpm: 112,
    roots: [38, 38, 41, 36, 38, 38, 34, 36],
    kick: [0, 3, 6, 10, 14],
    lead: [12, 19, 15, 12, 10, 7],
  },
  {
    bpm: 126,
    roots: [35, 38, 35, 33, 35, 38, 31, 33],
    kick: [0, 4, 7, 10, 12],
    lead: [19, 15, 14, 12, 7, 10],
  },
  {
    bpm: 133,
    roots: [40, 36, 38, 35, 40, 43, 38, 36],
    kick: [0, 2, 6, 9, 12],
    lead: [7, 10, 12, 19, 22, 19],
  },
]

const signals = {
  pickup: [76, 81],
  gate: [69, 76, 81],
  relay: [50, 57, 62, 66, 69, 76],
  tune: [64, 69, 71, 76],
  craft: [59, 66, 71, 74],
  chapter: [50, 57, 64, 66, 69, 74, 81],
  won: [62, 66, 69, 76, 74],
  save: [69, 73],
  wave: [50, 57, 62],
}
const pitch = (midi) => 440 * 2 ** ((midi - 69) / 12)
const unit = (v) => Math.max(0, Math.min(1, v))
const moving = (param, value, now, decay = 0.055) => param.setTargetAtTime(value, now, decay)

export class Sound {
  next = 0
  beat = 0
  voices = new Set()
  loops = new Map()
  mutedState = false
  rng = random(888)
  tape = new Score(this)
  cast = new Voice(this)
  get muted() {
    return this.mutedState
  }
  set muted(on) {
    this.mutedState = !!on
    if (!this.master) return
    moving(this.master.gain, on ? 0 : 0.88, this.ctx.currentTime, 0.006)
    if (on) {
      this.quiet()
      this.release('fx')
      this.tape.want(null)
    }
  }
  wake() {
    const Context = window.AudioContext || window.webkitAudioContext
    if (!Context) return
    if (!this.ctx) {
      try {
        this.ctx = new Context({ latencyHint: 'interactive' })
        this.setup()
      } catch {
        this.dispose()
        return
      }
    }
    if (['suspended', 'interrupted'].includes(this.ctx.state)) this.ctx.resume().catch(() => {})
    if (!this.muted) this.tape.unlock()
  }
  setup() {
    const c = this.ctx
    this.master = c.createGain()
    this.master.gain.value = this.muted ? 0 : 0.88
    const limiter = c.createDynamicsCompressor()
    limiter.threshold.value = -13
    limiter.knee.value = 7
    limiter.ratio.value = 10
    limiter.attack.value = 0.004
    limiter.release.value = 0.16
    this.master.connect(limiter).connect(c.destination)
    this.radio = c.createGain()
    this.radio.connect(this.master)
    this.music = c.createGain()
    this.music.connect(this.radio)
    // One shared, repeatable noise bed. Offset the channels to avoid mono
    // comb filtering. Filters below shape the same material into grit or air.
    this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate)
    const wave = this.noise.getChannelData(0)
    for (let n = 0; n < wave.length; n++) wave[n] = this.rng() * 2 - 1
  }
  dispose() {
    this.quiet()
    this.release('fx')
    this.ctx?.close?.().catch(() => {})
    this.ctx = this.master = this.radio = this.music = this.noise = this.vox = null
  }
  get active() {
    return !!this.master && !this.muted && !document.hidden
  }

  // Each source has exactly one route to the mix. No timer, network fetch,
  // or continuously running sequencer survives leaving the game screen.
  voice(bus, type, hz, pan = 0) {
    const c = this.ctx,
      air = type === 'noise'
    const src = air ? c.createBufferSource() : c.createOscillator()
    const amp = c.createGain()
    let freq
    if (air) {
      src.buffer = this.noise
      src.loop = true
      const filter = c.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.value = 0.85
      src.connect(filter).connect(amp)
      freq = filter.frequency
    } else {
      if (type === 'crowd') src.setPeriodicWave(this.chorus())
      else src.type = type
      src.connect(amp)
      freq = src.frequency
    }
    freq.value = hz
    amp.gain.value = 0
    let output = amp
    if ((pan || bus === 'combat') && c.createStereoPanner) {
      output = c.createStereoPanner()
      output.pan.value = pan
      amp.connect(output)
    }
    output.connect(bus === 'radio' ? this.radio : this.master)
    const v = { src, gain: amp.gain, freq, bus, pan: output.pan }
    this.voices.add(v)
    src.onended = () => {
      this.voices.delete(v)
      src.disconnect()
      amp.disconnect()
      if (output !== amp) output.disconnect()
    }
    return v
  }
  play(bus, at, hz, len, level, type = 'sine', end = hz, pan = 0, attack = 0.006) {
    // Leave headroom for contact feedback during a dense musical phrase.
    if (
      !this.active ||
      this.voices.size >= (bus === 'radio' ? 40 : 56) ||
      !(hz > 0 && end > 0 && len > 0 && level > 0)
    )
      return
    const voice = this.voice(bus, type, hz, pan)
    const { src, freq, gain } = voice
    freq.setValueAtTime(hz, at)
    if (end !== hz) freq.exponentialRampToValueAtTime(end, at + len)
    gain.setValueAtTime(0, at)
    gain.linearRampToValueAtTime(level, at + Math.min(attack, len * 0.45))
    gain.exponentialRampToValueAtTime(0.00005, at + len)
    if (type === 'noise') src.start(at, this.rng() * 3)
    else src.start(at)
    src.stop(at + len + 0.01)
    return voice
  }
  tone(hz, len = 0.15, gain = 0.04, type = 'triangle', end = hz) {
    if (this.active) this.play('fx', this.ctx.currentTime, hz, len, gain, type, end)
  }
  bed(id, bus, type, hz, level, pan = 0, decay = 0.14) {
    let v = this.loops.get(id)
    if (!v) {
      if (!level || this.voices.size >= 56) return
      v = this.voice(bus, type, hz, pan)
      this.loops.set(id, v)
      if (type === 'noise') v.src.start(0, this.rng() * 3)
      else v.src.start()
    }
    const now = this.ctx.currentTime
    moving(v.freq, hz, now, decay)
    moving(v.gain, level, now, decay)
  }
  release(bus) {
    if (!this.ctx) return
    const now = this.ctx.currentTime
    for (const v of this.voices) {
      if (v.bus !== bus) continue
      const value = v.gain.value
      v.gain.cancelScheduledValues(now)
      v.gain.setValueAtTime(value, now)
      v.gain.linearRampToValueAtTime(0, now + 0.025)
      v.src.stop(now + 0.028)
      this.voices.delete(v)
    }
    for (const [id, v] of this.loops) if (v.bus === bus) this.loops.delete(id)
  }
  quiet() {
    this.cast.stop()
    this.release('engine')
    this.release('combat')
    this.release('world')
    this.release('radio')
    if (globalThis.document?.hidden) this.release('fx')
    this.running = false
    this.station = this.gear = this.steps = this.wildlife = null
    this.next = this.nextMotion = this.shiftAt = this.hitAt = 0
    this.nextStrike = this.nextFinish = this.nextParry = this.nextWind = this.cheerUntil = 0
    this.earX = this.earZ = this.earYaw = 0
  }
  // Dialogue sits on top of the music instead of fighting it.
  hush(length) {
    if (!this.music) return
    const now = this.ctx.currentTime,
      g = this.music.gain
    g.cancelScheduledValues(now)
    if (length) moving(g, 0.3, now, 0.07)
    moving(g, 1, now + length, 0.3)
  }
  say(name, text, options) {
    return this.cast.say(name, text, options)
  }
  tell(lines) {
    return this.cast.tell(lines)
  }
  // Big moments only, so the announcer never talks over a whole combo.
  shout(line, wait = 0) {
    const now = this.ctx?.currentTime ?? 0
    if (!line || now < (this.nextShout || 0)) return
    this.nextShout = now + wait
    this.say('Announcer', line)
  }
  // Menus and scenes ask for a cue by name. Play picks its own in update().
  theme(id) {
    this.held = null
    return this.tape.want(id, true)
  }
  // The tab went away. Remember the cue so the same screen can bring it back.
  leave() {
    this.held = this.tape.now
    this.tape.want(null)
  }
  back() {
    if (this.held) this.theme(this.held)
  }
  duck(depth, length) {
    const now = this.ctx.currentTime,
      g = this.radio.gain
    g.cancelScheduledValues(now)
    moving(g, depth, now, 0.02)
    moving(g, 1, now + length, 0.18)
  }
  fx(t, i) {
    if (!this.active) return
    const at = this.ctx.currentTime
    const hit = (hz, len, vol, type, end, delay = 0, pan = 0, attack) =>
      this.play('fx', at + delay, hz, len, vol, type, end, pan, attack)
    if (t === 'chord' || t === 'beat') {
      // Exact cue pitches, timing and reward octave from the four radio lanes.
      const hz = [329, 392, 494, 659][i] * (t === 'beat' ? 1 : 2)
      hit(hz, 0.25, 0.075, 'triangle')
      return
    }
    if (t === 'gate' && i === 'Grid online') t = 'relay'
    // A single move can contact several targets on the same physics tick.
    // Keep the impact unified instead of layering identical phase-aligned hits.
    if (t === 'hit') {
      if (at < this.hitAt) return
      this.hitAt = at + 0.036
    }
    const notes = signals[t]
    if (Array.isArray(notes)) {
      const big = notes.length >= 4
      if (big) this.duck(0.32, 0.65)
      if (t === 'relay' || t === 'craft') {
        hit(1960, 0.055, 0.13, 'noise', 620)
        hit(123, 0.2, 0.1, 'triangle', 58, 0.046)
        hit(118, 0.29, 0.026, 'sawtooth', 470, 0.07)
      }
      const gap = t === 'chapter' || t === 'won' ? 0.126 : t === 'save' ? 0.04 : 0.069
      const level = t === 'save' ? 0.025 : 0.052
      notes.forEach((note, n) => {
        const hz = pitch(note),
          side = 0.35 * ((2 * n) / (notes.length - 1) - 1)
        hit(hz, big ? 0.84 : 0.38, level, 'sine', hz, gap * n, side)
        hit(hz * 2.003, 0.16, level * 0.26, 'sine', hz * 2, gap * n, -side)
      })
      return
    }
    switch (t) {
      case 'talk':
        this.duck(0.24, 1.05)
        hit(2700, 0.045, 0.043, 'noise', 800)
        hit(264, 0.11, 0.052, 'triangle', 304)
        hit(351, 0.19, 0.036, 'sine', 333, 0.078)
        break
      case 'momo':
        this.duck(0.52, 0.4)
        hit(467, 0.165, 0.046, 'triangle', 742, 0, -0.14)
        hit(784, 0.14, 0.045, 'sine', 693, 0.113)
        hit(622, 0.23, 0.044, 'sine', 932, 0.216, 0.16)
        break
      case 'select':
        hit(588, 0.097, 0.042, 'sine', 716)
        break
      case 'tick':
        hit(1320, 0.07, 0.036, 'triangle', 840)
        hit(3400, 0.047, 0.056, 'noise', 1600)
        break
      case 'hit':
      case 'hurt':
      case 'ko':
      case 'crash': {
        const heavy = t === 'ko' || t === 'crash'
        this.duck(heavy ? 0.36 : 0.64, heavy ? 0.24 : 0.08)
        hit(t === 'hurt' ? 115 : 170, heavy ? 0.41 : 0.19, 0.145, 'triangle', 37)
        hit(t === 'crash' ? 2850 : 1160, heavy ? 0.38 : 0.14, 0.185, 'noise', 145)
        if (heavy) hit(272, 0.24, 0.043, 'triangle', 72, 0.067)
        break
      }
      case 'block':
        hit(685, 0.18, 0.049, 'triangle', 620)
        hit(1730, 0.19, 0.092, 'noise', 390)
        break
      case 'jump':
        hit(172, 0.19, 0.039, 'triangle', 410)
        break
      case 'dash':
      case 'swing':
        hit(350, 0.24, 0.15, 'noise', t === 'dash' ? 3300 : 1620, 0, 0, 0.075)
        break
      case 'zap':
      case 'super':
        hit(96, 0.41, 0.08, 'triangle', 754)
        hit(1500, 0.32, 0.053, 'triangle', 98, 0.042)
        hit(320, 0.37, 0.11, 'noise', 5200, 0, 0, 0.085)
        break
      case 'miss':
        hit(210, 0.23, 0.064, 'triangle', 103)
        break
    }
  }
  combat(e) {
    if (!this.active || !e || !Object.hasOwn(strikes, e.move) || !['impact', 'windup'].includes(e.type))
      return
    const now = this.ctx.currentTime
    const { move } = e,
      [body, snap, tail, arc] = strikes[move]
    const power = unit(Number.isFinite(e.power) ? e.power : 0.54)
    const final = e.finish || move === 'KO'
    // Project the contact onto the camera's right axis, not world X.
    const dx = e.x - this.earX || 0,
      dz = e.z - this.earZ || 0
    const view = this.earYaw || 0
    const pan = 0.72 * Math.tanh((dx * Math.cos(view) + dz * Math.sin(view)) / 3.8)
    const trim = (0.68 + power * 0.32) / (1 + Math.hypot(dx, dz) * 0.032)
    const bend = 0.94 + this.rng() * 0.12
    const layer = (hz, end, len, level, type, delay = 0, side = pan, attack = 0.003) =>
      this.play('combat', now + delay, hz * bend, len, level * trim, type, end * bend, side, attack)
    const sweep = (duration, level, direction) => {
      const start = Math.tanh(pan - direction),
        end = Math.tanh(pan + direction)
      const whoosh = layer(360, snap, duration, level, 'noise', 0, start, duration * 0.42)
      whoosh?.pan?.setValueAtTime(start, now)
      whoosh?.pan?.linearRampToValueAtTime(end, now + duration * 0.85)
    }
    if (e.type === 'windup' || move === 'Slip') {
      if (now < this.nextWind) return
      this.nextWind = now + 0.045
      sweep(tail + 0.055, move === 'Slip' ? 0.16 : 0.12, arc)
      if (move === 'Meteor' || move === 'Nova') layer(74, 346, 0.27, 0.048, 'triangle', 0, -pan, 0.105)
      return
    }
    // Resolve multi-target contacts as one strike. A finish can still break
    // through an ordinary hit, but never stack several drops in one frame.
    if (this.ringKey?.endsWith('/fight')) this.shout(calls[move], 6)
    if (now < this.nextStrike && !final && move !== 'Parry') return
    if (final && now < this.nextFinish) return
    if (move === 'Parry' && now < this.nextParry) return
    this.nextStrike = now + 0.034
    if (final) this.nextFinish = now + 0.21
    if (move === 'Parry') this.nextParry = now + 0.09
    this.duck(final ? 0.17 : 0.69 - power * 0.29, final ? 0.42 : 0.065 + power * 0.07)
    this.cheerUntil = Math.max(this.cheerUntil || 0, now + (final ? 1.6 : 0.25 + power * 0.68))
    if (move === 'Parry' || move === 'Counter') {
      // An inharmonic ring cuts through low-end impacts on small speakers.
      layer(3890, 1370, 0.078, 0.14, 'noise')
      layer(835, 808, 0.32, 0.058, 'sine')
      layer(1763, 1744, 0.21, 0.032, 'sine', 0.008, -pan)
      if (move === 'Parry') return
    }
    // A non-final KO also has a same-frame contact event. Add only the
    // low tail in that case so the initial transient isn't doubled.
    if (!(move === 'KO' && !e.finish)) {
      layer(snap, 486, 0.057 + tail * 0.2, 0.173, 'noise')
      layer(body * 1.29, body * 0.38, tail, 0.104, 'triangle', 0.004)
      layer(610, 128, tail * 0.84, 0.164, 'noise', 0.012, pan * 0.76)
    }
    if (move === 'Hook' || move === 'Roundhouse' || move === 'SkyKick') sweep(tail * 0.78, 0.087, arc)
    if (move === 'Uppercut' || move === 'SkyKick') layer(145, 706, 0.27, 0.04, 'triangle', 0.015, -pan)
    if (move === 'Rush' || move === 'Breaker') {
      layer(snap * 0.71, 390, 0.11, 0.12, 'noise', 0.051, -pan)
      layer(body, 56, tail, 0.075, 'sine', 0.061, -pan)
    }
    if (move === 'Nova') {
      for (const side of [-0.69, 0.69]) layer(193 + side * 10, 1140, 0.39, 0.052, 'triangle', 0.01, side)
      layer(3280, 290, 0.5, 0.089, 'noise', 0.09, 0, 0.08)
    }
    if (final || power > 0.7 || move === 'Meteor' || move === 'Nova') {
      layer(95, 36, final ? 0.55 : 0.33, 0.099, 'sine', 0.023, final ? 0 : pan * 0.65, 0.021)
      layer(218, 74, 0.22, 0.054, 'triangle', 0.044, pan * 0.86)
      if (final) layer(1690, 322, 0.39, 0.106, 'noise', 0.138, -pan, 0.018)
    }
  }
  // A cluster of distant voices behind the broad crowd noise. Each partial
  // around 180–270 Hz has its own phase and a pair of vowel resonances.
  // Two slightly different speeds keep the banks of seats out of sync.
  chorus() {
    if (this.vox) return this.vox
    const real = new Float32Array(256),
      imag = new Float32Array(256)
    for (let i = 24; i <= 37; i++) {
      for (let harmonic = 1; harmonic <= 6; harmonic++) {
        const bin = harmonic * i
        const phase = this.rng() * Math.PI * 2
        const hz = bin * 7.4
        const weight =
          (0.25 + Math.exp(-(((hz - 675) / 185) ** 2)) + 0.6 * Math.exp(-(((hz - 1140) / 215) ** 2))) /
          Math.sqrt(harmonic)
        real[bin] += Math.cos(phase) * weight
        imag[bin] += Math.sin(phase) * weight
      }
    }
    this.vox = this.ctx.createPeriodicWave(real, imag)
    return this.vox
  }
  ringCue(a, venue, now, music) {
    const over = a.phase === 'outro'
    this.nextShout = 0
    if (a.phase === 'intro')
      this.shout(
        a.mode === 'practice'
          ? announcer.practice
          : a.mode === 'survival'
            ? announcer.wave
            : announcer.rounds[(a.round - 1) % 6],
        3.2,
      )
    else if (over)
      this.shout(
        a.won
          ? a.mode === 'survival'
            ? announcer.clear
            : announcer.won
          : a.timeOut
            ? announcer.time
            : announcer.lost,
        3,
      )
    if (a.phase === 'intro') {
      this.play('combat', now, 86, 0.6, 0.086, 'triangle', 46)
      this.play('combat', now, 210, 0.66, 0.078, 'noise', 1790, 0, 0.28)
      return
    }
    // The bell marks a rule change, so it remains audible with Radio off.
    const bell = 618 + 36 * venue
    for (const offset of over ? [0.04, 0.23] : [0]) {
      this.play('combat', now + offset, 2980, 0.067, 0.085, 'noise', 900)
      this.play('combat', now + offset, bell, 0.82, 0.061, 'sine', bell * 0.992)
      this.play('combat', now + offset, bell * 2.58, 0.46, 0.028, 'sine', bell * 2.57, -0.18)
    }
    if (over && music && !this.tape.now) {
      const root = rings[venue].roots[0]
      const cadence = a.won ? [0, 7, 12, 19, 24] : [12, 10, 7, 0]
      cadence.forEach((note, i) => {
        const hz = pitch(root + note + 12)
        this.play('radio', now + 0.35 + i * 0.13, hz, 0.71, 0.047, 'triangle', hz, i * 0.14 - 0.3, 0.025)
      })
    }
  }
  arenaMix(s, now, music) {
    const a = s.arena,
      venue = a.venue === 1 || a.venue === 2 ? a.venue : 0
    const key = a.mode + '/' + venue + '/' + a.round + '/' + a.phase
    if (key !== this.ringKey) {
      this.release('radio')
      this.release('world')
      this.steps = this.wildlife = null
      this.ringKey = key
      this.beat = 0
      this.next = this.nextMotion = now
      this.ringCue(a, venue, now, music)
    }
    const hype = unit((s.p.hype || 0) * 0.006 + (s.p.combo || 0) * 0.064)
    const round = unit(((a.round || 1) - 1) / 5)
    const stress = unit(0.14 + round * 0.28 + hype * 0.62 + (a.mode === 'survival' ? 0.16 : 0))
    if (now >= this.nextMotion) {
      this.nextMotion = now + 1 / 24
      const response = unit((this.cheerUntil || 0) - now)
      const swell = a.phase === 'outro' ? (a.won ? 0.88 : 0.3) : 0.32 * stress + response * 0.69
      const level = (a.mode === 'practice' ? 0.29 : 1) * (0.02 + swell * 0.085)
      const roll = Math.sin(now * 2.6) * 0.14 + Math.cos(now * 1.2) * 0.12
      this.bed('standsL', 'world', 'noise', 417 + 235 * swell, level * (1 + roll), -0.8, 0.19)
      this.bed('standsR', 'world', 'noise', 584 + 345 * swell, level * (1 - roll), 0.8, 0.23)
      this.bed('cheers', 'world', 'noise', 1390 + 224 * roll, level * swell * 0.38, 0.2, 0.26)
      this.bed('voicesL', 'world', 'crowd', 6.41 + 1.16 * swell + roll, level * swell * 0.57, -0.72, 0.18)
      this.bed('voicesR', 'world', 'crowd', 6.83 + 1.32 * swell - roll, level * swell * 0.53, 0.65, 0.21)
    }
    return { venue, stress, bpm: rings[venue].bpm + Math.round(stress * 12) }
  }
  ringScore(mix, n, at, step) {
    const { venue, stress } = mix,
      band = rings[venue]
    const count = n % 16,
      bar = Math.floor(n / 16) % 8
    const root = band.roots[bar],
      fill = bar === 3 || bar === 7
    const note = (hz, len, amp, type, end, pan = 0, lag = 0) =>
      this.play('radio', at + lag, hz, len, amp, type, end, pan, 0.005)
    if (band.kick.includes(count) || (stress > 0.62 && count === 15)) {
      note(123, 0.29, 0.083, 'sine', 39)
      note(1260, 0.074, 0.048, 'noise', 245)
    }
    if (count === 4 || count === 12 || (fill && count === 14)) {
      note(227, 0.18, 0.047, 'triangle', 113)
      note(2360, 0.2, 0.074, 'noise', 780, -0.18)
      note(2080, 0.13, 0.052, 'noise', 960, 0.29, 0.022)
    }
    if (count % 2 === 0 || stress > 0.56)
      note(
        6480,
        count % 4 === 2 ? 0.114 : 0.056,
        count % 2 ? 0.012 : 0.018,
        'noise',
        4200,
        count % 4 ? -0.35 : 0.28,
      )
    if ([0, 3, 6, 8, 11, 14].includes(count)) {
      const bass = pitch(root + (count === 11 ? 7 : 0))
      note(bass, step * 3.9, 0.068, 'triangle')
      note(bass * 2.004, step * 2.2, 0.017 + stress * 0.014, 'triangle', bass * 2)
    }
    const motif = [0, 3, 5, 8, 10, 14].indexOf(count)
    if (motif >= 0 && (stress > 0.47 || motif % 2 === bar % 2)) {
      const answer = Math.floor(n / 128) % 2
      const hz = pitch(root + 12 + band.lead[answer ? 5 - motif : motif])
      note(hz, step * 3.7, 0.024, 'triangle', hz, motif % 2 ? -0.32 : 0.32)
      if (stress > 0.75 || fill) note(hz * 2, step * 2.3, 0.012, 'sine', hz * 2, -0.41, step)
    }
  }

  drive(s) {
    if (!s.car || !this.active) {
      if (this.running) this.release('engine')
      this.running = false
      this.gear = null
      return
    }
    const now = this.ctx.currentTime,
      p = s.p
    const speed = Math.abs(p.speed),
      amount = unit(speed / 30)
    const { gear, rpm } = revs(p.speed)
    const model = s.k === 'L' ? 6 : s.save.model
    // Cylinder pulse, intake harmonics and road noise have separate responses.
    const base = (rpm / 60) * ([2.25, 2.46, 1.49, 1.68, 1.52, 1.96, 1.4][model] || 2)
    const load = p.braking ? 0.48 : p.nitro ? 1.27 : 1
    const vol = (0.023 + amount * 0.034) * load
    if (!this.running) {
      this.play('engine', now, 62, 0.45, 0.08, 'triangle', 118)
      this.play('engine', now, 810, 0.25, 0.1, 'noise', 150)
    } else if (
      typeof this.gear === 'number' &&
      typeof gear === 'number' &&
      gear !== this.gear &&
      now >= (this.shiftAt || 0)
    ) {
      this.shiftAt = now + 0.16
      this.play('engine', now, 105, 0.115, 0.082, 'sine', 36)
      this.play('engine', now, 2420, 0.17, 0.072, 'noise', 500, 0.2)
    }
    this.gear = gear
    this.running = true
    this.bed('motor', 'engine', 'triangle', base, vol, 0, 0.053)
    this.bed('body', 'engine', 'sine', base * 0.5, vol * 0.68, 0, 0.064)
    this.bed('intake', 'engine', 'triangle', base * 2.008, vol * (amount + 0.2) * 0.38, -0.16, 0.042)
    this.bed('road', 'engine', 'noise', 256 + amount * 590, amount * (s.condition === 2 ? 0.13 : 0.088))
    this.bed('turbo', 'engine', 'noise', 3420, p.nitro ? 0.062 : 0, 0.24, 0.083)
    const slip = p.drift ? unit(speed / 14) : p.braking ? amount * 0.4 : 0
    this.bed('tires', 'engine', 'noise', 1120 + amount * 770, 0.15 * slip, -0.2, 0.066)
    this.bed('skid', 'engine', 'sine', 694 + 140 * amount + Math.sin(now * 41) * 14, 0.015 * slip)
  }
  landscape(s, district) {
    const now = this.ctx.currentTime,
      p = s.p
    const flying = s.flying || p.flying
    const speed = Math.abs(p.speed)
    const wind = flying ? 0.58 + 0.42 * unit(speed / 95) : 0
    const rain = s.condition === 2
    const gust = 0.65 + 0.22 * Math.sin(now * 0.76) + 0.13 * Math.cos(now * 1.74)
    const ridge = s.ridge,
      indoor = s.k === 'M' || s.k === 'U'
    const loudness = s.car ? 0.5 : 1
    const hum = indoor ? 87 : ridge ? 210 : 130 + district * 13
    this.bed('horizon', 'world', 'noise', hum + 85 * gust, (0.076 + 0.056 * gust) * loudness, -0.45)
    this.bed(
      'breeze',
      'world',
      'noise',
      410 + gust * 270 + wind * 740,
      (ridge ? 0.052 : 0.027) * gust * loudness + wind * 0.092,
      0.42,
    )
    this.bed('spray', 'world', 'noise', 4150, rain ? 0.039 * gust : wind * 0.021, -0.27)
    this.bed(
      'transformer',
      'world',
      'sine',
      120,
      s.frequency && s.save.frequency?.power?.[district] ? 0.006 : 0,
    )
    // Rhythm comes from actual movement, so pushing against a wall stays quiet.
    const last = this.steps
    const travel = last ? Math.hypot(p.x - last.x, p.z - last.z) : 0
    const walking = !s.car && !flying && !p.y && s.hero !== 3 && travel < 2.5
    const stride = speed > 6 ? 2.25 : 1.73
    let distance = walking ? travel + (last?.distance || 0) : 0
    let side = last?.side || -1
    if (distance > stride || (walking && last?.airborne)) {
      side *= -1
      distance = 0
      const weight = last?.airborne ? 1.5 : 0.75 + this.rng() * 0.28
      this.play('world', now, ridge ? 740 : 490, 0.117, 0.089 * weight, 'noise', 152, side * 0.18)
      this.play('world', now + 0.013, ridge ? 129 : 166, 0.11, 0.043 * weight, 'sine', 62)
      if (ridge || rain)
        this.play('world', now + 0.027, 3700, 0.144, 0.041 * weight, 'noise', 950, side * 0.31)
    }
    this.steps = { x: p.x, z: p.z, distance, side, airborne: p.y > 0.08 && !flying }
    this.wildlife ??= now + 1.45
    if (now < this.wildlife || s.car || flying || indoor) return
    this.wildlife = now + 4 + this.rng() * 7
    const dir = this.rng() > 0.5 ? 1 : -1
    if (ridge) {
      const call = 1790 + this.rng() * 530
      this.play('world', now, call, 0.21, 0.011, 'sine', call * 1.53, dir * 0.69, 0.061)
      this.play('world', now + 0.18, call * 1.22, 0.33, 0.008, 'sine', call * 0.9, dir * 0.62, 0.047)
    } else {
      // Pass-by. The higher tone approaches, then recedes on the other side.
      this.play('world', now, 383, 2.4, 0.056, 'noise', 871, dir * 0.64, 0.91)
      this.play('world', now + 0.57, 188, 1.88, 0.014, 'sine', 119, -dir * 0.43, 0.56)
      this.play('world', now + 0.82, 811, 2.4, 0.047, 'noise', 288, -dir * 0.74, 0.38)
    }
  }

  score(s, id, n, start, step) {
    const line = stations[id],
      beat = n % 16,
      bar = Math.floor(n / 16) % 4
    const now = start + (beat % 2 ? step * line.swing : 0)
    const play = (hz, duration, level, type, end, pan = 0, offset = 0, attack) =>
      this.play('radio', now + offset, hz, duration, level, type, end, pan, attack)
    const energized = s.roamMode === 'fight' || ['B', 'H', 'K', 'Y'].includes(s.k)
    const open = s.ridge || s.flying || s.k === 'P'
    // Thirty-two bars. A response, an instrumental break and a sparse
    // reprise give the lead space. In an encounter the pulse never drops.
    const section = Math.floor(n / 64) % 8
    const response = [1, 3, 6].includes(section)
    const breakdown = !energized && !s.car && (section === 2 || (section === 7 && bar < 3))
    const strength = breakdown ? 0.27 : open ? 0.42 : energized ? 1.2 : 1
    const chord = line.chords[bar]
    const power = s.save.frequency?.power
    const lit = s.frequency ? (Array.isArray(power) ? power.filter(Boolean).length : 0) : 5
    if (line.kick.includes(beat) || (energized && beat === 14)) {
      play(125, 0.31, 0.098 * strength, 'sine', 39)
      play(1150, 0.054, 0.056 * strength, 'noise', 270)
    }
    if ((id === 2 ? beat === 8 : beat === 4 || beat === 12) && !open && !breakdown) {
      play(205, 0.17, 0.04, 'triangle', 117)
      play(1980, 0.26, 0.094, 'noise', 850, -0.11)
      play(3740, 0.17, 0.061, 'noise', 1300, 0.15, 0.017)
    }
    if ((beat % 2 === 0 || energized || s.car) && !open && !breakdown && lit > 0)
      play(
        7400,
        beat % 4 === 2 ? 0.149 : 0.061,
        beat % 2 ? 0.012 : 0.021,
        'noise',
        5100,
        beat % 4 ? 0.3 : -0.23,
      )
    if (line.bass.includes(beat)) {
      const bass = pitch(chord[0] + (beat === 14 ? 7 : 0))
      play(bass, step * 3.8, 0.074 * strength, 'triangle', bass)
      if (energized || s.car) play(bass * 2, step * 2.4, 0.031, 'triangle')
    }
    if (line.keys.includes(beat) && (beat === line.keys[0] || (!open && lit > 1))) {
      const len = open || breakdown ? 3.7 : id === 2 ? 2.3 : id === 1 ? 0.42 : 1.21
      for (let i = 1; i <= 3; i++) {
        const hz = pitch(chord[i] + (section >= 4 && i === 1 ? 12 : 0))
        play(
          hz,
          len,
          0.029,
          id === 1 ? 'triangle' : 'sine',
          hz,
          (i - 2) * 0.44,
          i * 0.012,
          open || breakdown ? 0.31 : 0.014,
        )
        if (id !== 1) play(hz * 2.004, len * 0.45, 0.008, 'sine', hz * 2, (2 - i) * 0.49, i * 0.014)
      }
    }
    const phrase = (response ? [0, 3, 7, 12] : [1, 6, 9, 14]).indexOf(beat)
    if (phrase === -1 || section === 5 || (!open && lit < 3 && !energized)) return
    const note = (response ? line.reply : line.melody)[bar][phrase]
    if (!note || (breakdown && phrase % 2 === 0)) return
    const hz = pitch(note + (id === 1 && s.car ? 12 : 0))
    play(hz, step * 4.7, 0.024, id === 1 ? 'triangle' : 'sine', hz, -0.23, 0, 0.023)
    if (lit > 3) play(hz * 1.002, step * 4, 0.009, 'sine', hz, 0.42, step * 3)
    if (lit === 5 && phrase === 2) play(hz * 2, step * 4.5, 0.007, 'sine', hz * 2, 0.25, step * 2)
  }
  update(s, music, station = 0) {
    if (!this.active) {
      if (this.voices.size) this.quiet()
      this.tape.want(null)
      return
    }
    const now = this.ctx.currentTime
    this.earX = s.p.x
    this.earZ = s.p.z
    this.earYaw = (s.view || 0) + (s.orbit || 0)
    const puzzle = s.k === 'J' || s.k === 'P'
    const arena = !puzzle && s.arena
    // The timing puzzle owns the audio clock, even with Radio switched off.
    const id = !music || s.k === 'J' ? -1 : arena ? 3 : station === 1 || station === 2 ? station : 0
    const recorded = this.tape.want(music ? cueFor(s, station, this.tape.turn) : null)
    if (id !== this.station) {
      this.release('radio')
      this.station = id
      this.next = now
      // Pause and menu visits keep the current program's place.
      if (id >= 0 && id !== this.program) {
        this.program = id
        this.beat = 0
      }
    }
    if (!arena && this.ringKey) {
      this.release('world')
      this.release('combat')
      this.ringKey = null
      this.nextMotion = this.cheerUntil = 0
    }
    let mix
    if (arena) {
      if (this.running) this.drive({ car: false })
      mix = this.arenaMix(s, now, music)
      if (arena.phase !== 'fight') return
    } else if (puzzle) {
      if (this.steps) {
        this.release('world')
        this.steps = null
      }
      if (this.running) this.drive(s)
    } else if (now >= (this.nextMotion || 0) || !!s.car !== !!this.running) {
      this.nextMotion = now + 1 / 32
      this.drive(s)
      const zone = s.roam && !s.metro && !s.ridge ? districtOf(s.p) : s.zone || 0
      this.landscape(s, zone)
    }
    if (id < 0 || recorded) return
    const step = 15 / (mix ? mix.bpm : stations[id].bpm + (s.car ? 6 : s.ridge || s.night ? -5 : 0))
    // Schedule on the audio clock. Skip beats lost to a loading stall instead
    // of playing all the missed notes at once on the next animation frame.
    if (this.next < now - step) {
      const skipped = Math.ceil((now - this.next) / step)
      this.beat += skipped
      this.next += skipped * step
    }
    while (this.next < now + 0.145) {
      const at = Math.max(now, this.next)
      if (mix) this.ringScore(mix, this.beat++, at, step)
      else this.score(s, id, this.beat++, at, step)
      this.next += step
    }
  }
}
