import { revs } from './fleet.js'
// Small, original sequencer. All audio is generated locally after an input gesture.
export class Sound {
  next = 0
  beat = 0
  wake() {
    if (!window.AudioContext) return
    if (!this.ctx) this.ctx = new AudioContext()
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
  }
  tone(hz, len = 0.15, gain = 0.04, type = 'triangle', end = hz) {
    if (!this.ctx || this.muted) return
    const c = this.ctx,
      now = c.currentTime,
      o = c.createOscillator(),
      v = c.createGain()
    o.type = type
    o.frequency.setValueAtTime(hz, now)
    o.frequency.exponentialRampToValueAtTime(end, now + len)
    v.gain.setValueAtTime(0.0001, now)
    v.gain.exponentialRampToValueAtTime(gain, now + 0.008)
    v.gain.exponentialRampToValueAtTime(0.0001, now + len)
    o.connect(v).connect(c.destination)
    o.start()
    o.stop(now + len + 0.01)
  }
  fx(t, i) {
    if (t === 'chord' || t === 'beat') {
      this.tone([329, 392, 494, 659][i] * (t === 'beat' ? 1 : 2), 0.25, 0.065)
      return
    }
    const fx = {
      gate: [580, 0.34, 0.08, 'sine', 1150],
      save: [860, 0.2, 0.04],
      dash: [300, 0.14, 0.05, 'triangle', 100],
      wave: [196, 0.35, 0.065, 'triangle', 294],
      hit: [125, 0.16, 0.16, 'triangle', 33],
      swing: [220, 0.12, 0.036, 'sawtooth', 55],
      hurt: [112, 0.19, 0.077, 'sawtooth', 32],
      jump: [196, 0.14, 0.04, 'triangle', 392],
      ko: [155, 0.26, 0.14, 'square', 30],
      select: [465, 0.09, 0.038, 'sine', 740],
      block: [980, 0.14, 0.06],
      crash: [91, 0.25, 0.09, 'sawtooth', 24],
      super: [99, 0.4, 0.09, 'sawtooth', 444],
      zap: [960, 0.31, 0.045, 'square', 100],
      tick: [540, 0.1, 0.03],
      miss: [122, 0.21, 0.05],
      won: [440, 0.64, 0.06, 'triangle', 880],
    }
    if (fx[t]) this.tone(...fx[t])
  }
  quiet() {
    const engine = this.engine
    if (!engine || !this.running) return
    const now = this.ctx.currentTime
    engine.gain.gain.cancelScheduledValues(now)
    engine.gain.gain.setTargetAtTime(0, now, 0.044)
    this.running = false
  }
  drive(s) {
    if (!s.car || this.muted || !this.ctx || document.hidden) {
      this.quiet()
      return
    }
    const ctx = this.ctx,
      now = ctx.currentTime
    if (!this.engine) {
      const gain = ctx.createGain(),
        lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.Q.value = 0.68
      gain.gain.value = 0
      lp.connect(gain).connect(ctx.destination)
      const voices = []
      for (const [harmonic, level] of [
        [0.5, 0.33],
        [1, 0.46],
        [2, 0.16],
        [3.007, 0.122],
        [4.011, 0.09],
        [6.005, 0.064],
      ]) {
        const voice = ctx.createOscillator(),
          mix = ctx.createGain()
        voice.type = harmonic < 1 ? 'sine' : 'triangle'
        mix.gain.value = level
        voice.connect(mix).connect(lp)
        voice.start()
        voices.push({ voice, harmonic })
      }
      this.engine = { gain, lp, voices }
    }
    this.running = true
    const { rpm } = revs(s.p.speed),
      { gain, lp, voices } = this.engine
    const low = s.k === 'L' || s.save.model >= 3
    const amount = Math.min(1, Math.abs(s.p.speed) / 25)
    for (const { voice, harmonic } of voices)
      voice.frequency.setTargetAtTime((((low ? 0.98 : 1.4) * rpm) / 60) * harmonic, now, 0.065)
    lp.frequency.setTargetAtTime(175 + amount * 595 + (s.p.nitro ? 620 : 0), now, 0.1)
    gain.gain.setTargetAtTime(
      (low ? 0.068 : 0.061) * (0.41 + 0.69 * amount) * (s.p.braking ? 0.54 : 1),
      now,
      0.055,
    )
  }

  update(s, music, station = 0) {
    this.drive(s)
    if (!this.ctx || this.muted || s.k === 'J') return
    const now = this.ctx.currentTime
    if (now < this.next) return
    this.next = now + (station === 1 ? 0.129 : station === 2 ? 0.242 : s.car ? 0.148 : s.night ? 0.214 : 0.178)
    const i = this.beat++ % 64,
      base = [110, 82.41, 65.41, 98][Math.floor(i / 16)] * 2 ** (s.zone / 12)
    if (music && station === 1) {
      const bar = i % 16
      const root = [73.42, 110, 87.31, 98][Math.floor(i / 16)]
      if (bar % 4 === 0) this.tone(117, 0.17, 0.06, 'sine', 31)
      if (bar % 2 === 0) this.tone(root * (bar === 6 ? 1.5 : 1), 0.16, 0.029, 'triangle')
      if ([1, 4, 7, 9, 11, 14].includes(bar))
        this.tone(root * [4, 3, 4.75, 6][Math.floor(bar / 4)], 0.155, 0.009, 'square')
      if (bar === 4 || bar === 12) this.tone(2280, 0.05, 0.011, 'triangle', 400)
    } else if (music && station === 2) {
      const root = [65.41, 82.41, 87.31, 73.42][Math.floor(i / 16)]
      if (i % 4 === 0) {
        for (const r of [1, 2.5, 3, 4.5]) this.tone(root * r, 1.32, 0.016, 'sine')
      }
      if (i % 8 === 6 || i % 16 === 13) this.tone(root * (i % 2 ? 6 : 5), 0.62, 0.025, 'triangle')
    } else if (music) {
      if (i % 4 === 0 || i % 16 === 11) this.tone(i % 8 === 4 ? 142 : 97, 0.23, 0.062, 'sine', 35)
      if ([0, 3, 6, 9, 12, 14].includes(i % 16))
        this.tone(base * (i % 8 === 6 ? 1.5 : 1), 0.42, 0.042, 'triangle')
      if (i % 4 === 2) this.tone(3185, 0.047, 0.007, 'square', 1300)
      if ([0, 5, 7, 10, 14].includes(i % 16))
        this.tone(base * [4, 6, 4.76, 8, 6, 8, 4, 6][i % 8], 0.33, 0.018, 'sine')
    }
  }
}
