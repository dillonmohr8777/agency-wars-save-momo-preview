// The recorded score. One cue plays at a time and changes with a crossfade.
// Nothing downloads until the player's first tap, and a cue that cannot load
// hands the mode back to the built-in synth.
const pairs = ['wmom', 'night', 'pier']
const level = {
  title: 0.62,
  'scene-warm': 0.4,
  below: 0.62,
  heist: 0.56,
  trail: 0.6,
}
// The song each faction puts on the air once it holds the channel.
export const endings = ['wmom-2', 'below', 'night-2']
const stations = ['commons', 'underground', 'syndicate']
export const cues = [
  'title',
  ...pairs.flatMap((p) => [p + '-1', p + '-2']),
  'trail',
  'flight',
  'below',
  'heist',
  'brawl',
  'ring-1',
  'ring-2',
  'ring-3',
  'scene-warm',
]
// What the player should be hearing in this moment of play.
export function cueFor(s, station = 0, turn = 0) {
  if (s.k === 'J') return null // the rhythm puzzle plays its own notes
  if (s.arena) return 'ring-' + ((s.arena.venue === 1 || s.arena.venue === 2 ? s.arena.venue : 0) + 1)
  if (s.underground) return 'below'
  if (s.k === 'M' || s.k === 'U') return 'heist'
  if (s.ridge) return 'trail'
  if (s.metro && s.flying) return 'flight'
  if (s.roamMode === 'fight' || (s.k && 'BHKY'.includes(s.k))) return 'brawl'
  const dial = pairs[station] || pairs[0]
  const won = s.frequency && s.save?.frequency?.ending
  if (won && turn % 3 === 2 && stations.includes(won)) return endings[stations.indexOf(won)]
  return dial + '-' + ((turn % 2) + 1)
}
// Menus, cutscenes and endings. `idle` means no game is waiting behind the menu.
const tense = new Set([10, 11, 12, 28, 43])
export function menuCue(mode, detail, idle = true) {
  if (mode === 'film') return tense.has(detail) ? 'below' : 'scene-warm'
  if (mode === 'ending') return 'wmom-1'
  return idle || mode === 'brief' ? 'title' : null
}

// A few milliseconds of silence. Playing it inside a tap is what lets iPhones and Safari
// start music later, from the game loop, on the same element.
const silence =
  'data:audio/wav;base64,' +
  btoa(
    'RIFF\x44\0\0\0WAVEfmt \x10\0\0\0\x01\0\x01\0\x40\x1f\0\0\x40\x1f\0\0\x01\0\x08\0data\x20\0\0\0' +
      '\x80'.repeat(32),
  )
const patience = 3

export class Score {
  constructor(sound, root = './assets/score/') {
    this.sound = sound
    this.root = root
    this.decks = []
    this.failed = new Set()
    this.turn = 0
    this.now = null
    this.deck = null
  }
  // Called from every tap and key press.
  unlock() {
    const c = this.sound.ctx
    if (!c) return
    while (this.decks.length < 2) {
      const audio = new Audio()
      audio.preload = 'auto'
      const gain = c.createGain()
      gain.gain.value = 0
      c.createMediaElementSource(audio).connect(gain)
      gain.connect(this.sound.music)
      const deck = { audio, gain, id: null, asking: false, blocked: false, asked: 0, tried: -9 }
      audio.onerror = () => {
        if (!deck.id) return
        this.failed.add(deck.id)
        if (this.deck === deck) this.now = this.deck = null
        deck.id = null
      }
      audio.onended = () => {
        if (!deck.id) return
        if (this.deck === deck) {
          this.turn++
          this.now = this.deck = null
        }
        deck.id = null
      }
      this.decks.push(deck)
    }
    for (const deck of this.decks) {
      if (deck.free) continue
      deck.free = true
      if (!deck.id) deck.audio.src = silence
      deck.audio.play().catch(() => (deck.free = false))
    }
    if (this.deck?.blocked) this.start(this.deck)
  }
  start(deck) {
    const { id } = deck
    deck.asking = true
    deck.tried = this.sound.ctx.currentTime
    deck.audio
      .play()
      .then(() => {
        deck.blocked = false
      })
      .catch((e) => {
        if (deck.id !== id || e.name === 'AbortError') return
        // A blocked play waits for the next tap. Anything else hands the mode to the synth.
        if (e.name === 'NotAllowedError') deck.blocked = true
        else {
          this.failed.add(id)
          if (this.deck === deck) this.now = this.deck = null
          deck.id = null
        }
      })
      .finally(() => (deck.asking = false))
  }
  // True while the recording owns the music. The synth covers every other case.
  want(id, loop = false) {
    if (!this.sound.active || this.failed.has(id)) id = null
    if (!this.sound.ctx) return false
    if (id && !this.decks.length) this.unlock()
    const at = this.sound.ctx.currentTime
    if (id !== this.now) {
      const last = this.deck
      this.now = id
      this.deck = null
      if (last) {
        last.gain.gain.cancelScheduledValues(at)
        last.gain.gain.setTargetAtTime(0, at, 0.22)
        clearTimeout(last.rest)
        last.rest = setTimeout(() => this.deck !== last && last.audio.pause(), 1200)
      }
      if (id) {
        // Coming back to a cue picks it up where it stopped.
        const deck = this.decks.find((d) => d.id === id) || this.decks.find((d) => d !== last)
        clearTimeout(deck.rest)
        if (deck.id !== id) {
          deck.audio.pause()
          deck.id = id
          deck.audio.src = this.root + id + '.m4a'
        }
        this.deck = deck
        deck.asked = at
        deck.blocked = false
        deck.gain.gain.cancelScheduledValues(at)
        deck.gain.gain.setTargetAtTime(level[id] ?? 0.7, at, last ? 0.35 : 0.12)
        this.start(deck)
      }
    }
    const deck = this.deck
    if (!deck) return false
    deck.audio.loop = loop || !/^(wmom|night|pier)-/.test(id)
    // A call, a headset or a media key can stop the element from outside.
    if (deck.audio.paused && !deck.audio.ended && !deck.asking && at - deck.tried > 1.5) this.start(deck)
    const playing = !deck.audio.paused && deck.audio.readyState > 2
    return !deck.blocked && (playing || at - deck.asked < patience)
  }
}
