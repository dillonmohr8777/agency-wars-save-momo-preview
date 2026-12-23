// Every spoken line has one recording, addressed by who says it and what they say.
// Edit a line in the script and its id changes, so a stale take can never play.
const roles = {
  'Iris Bell': 'iris',
  'Sol Vega': 'sol',
  'Wynn Park': 'wynn',
  'Rue Mercer': 'rue',
  'Tess & Theo': 'tess',
  'Preston Crowne III': 'crowne',
  'Crownie 01': 'crownie',
  'Crownie 02': 'crownie',
  Everyone: 'narrator',
}
export const roleOf = (name) => roles[name] || name.toLowerCase()
export function lineId(name, text) {
  let h = 0x811c9dc5
  const key = roleOf(name) + '|' + text
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193)
  return (h >>> 0).toString(16).padStart(8, '0')
}
// Momo is the one being briefed when his name is on the card. Dispatch reads it to him.
export const briefer = (contact) => (contact === 'Momo' ? 'Dispatch' : contact)

export class Voice {
  constructor(sound, root = './assets/voice/') {
    this.sound = sound
    this.root = root
    this.on = true
    this.clips = new Map()
    this.turn = 0
  }
  load(id) {
    if (!this.clips.has(id)) {
      const clip = fetch(this.root + id + '.m4a')
        .then((r) => {
          if (!r.ok) throw Error('No take ' + id)
          return r.arrayBuffer()
        })
        .then((b) => this.sound.ctx.decodeAudioData(b))
        .catch(() => {
          this.clips.delete(id)
          return null
        })
      this.clips.set(id, clip)
      if (this.clips.size > 24) this.clips.delete(this.clips.keys().next().value)
    }
    return this.clips.get(id)
  }
  // One person talks at a time. A new line replaces the last one.
  async say(name, text, { radio = false } = {}) {
    this.stop()
    const turn = this.turn
    if (!this.on || !this.sound.active) return false
    const buffer = await this.load(lineId(name, text))
    if (!buffer || turn !== this.turn || !this.on || !this.sound.active) return false
    const c = this.sound.ctx
    const src = c.createBufferSource(),
      gain = c.createGain()
    src.buffer = buffer
    gain.gain.value = radio ? 1.15 : 1
    let out = src
    if (radio) {
      for (const [type, hz] of [
        ['highpass', 380],
        ['lowpass', 3300],
      ]) {
        const filter = c.createBiquadFilter()
        filter.type = type
        filter.frequency.value = hz
        out.connect(filter)
        out = filter
      }
    }
    out.connect(gain).connect(this.sound.master)
    this.playing = { src, gain }
    this.sound.hush(buffer.duration)
    this.finished = new Promise((done) => {
      src.onended = () => {
        gain.disconnect()
        if (this.playing?.src === src) this.playing = null
        done()
      }
    })
    src.start()
    return true
  }
  // Several lines in a row. Anything else that speaks, or leaving the screen, ends the run.
  async tell(lines) {
    for (const [name, text] of lines) {
      if (!(await this.say(name, text))) return
      const turn = this.turn
      await this.finished
      if (turn !== this.turn) return
    }
  }
  stop() {
    this.turn++
    const now = this.playing
    this.playing = null
    if (!now) return
    const c = this.sound.ctx
    try {
      now.gain.gain.setTargetAtTime(0, c.currentTime, 0.02)
      now.src.stop(c.currentTime + 0.09)
    } catch {}
    this.sound.hush(0)
  }
}
