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
// Menus, cutscenes and endings.
const tense = new Set([10, 11, 12, 28, 43])
export function menuCue(mode, detail) {
  if (mode === 'film') return tense.has(detail) ? 'below' : 'scene-warm'
  if (mode === 'ending') return 'wmom-1'
  return ['title', 'fightmenu', 'fightcard', 'fightguide', 'journal', 'brief', 'jobs', 'showroom'].includes(
    mode,
  )
    ? 'title'
    : null
}

export class Score {
  constructor(sound, root = './assets/score/') {
    this.sound = sound
    this.root = root
    this.decks = new Map()
    this.failed = new Set()
    this.turn = 0
    this.now = null
  }
  deck(id) {
    if (this.decks.has(id)) return this.decks.get(id)
    const c = this.sound.ctx
    const audio = new Audio()
    audio.preload = 'auto'
    audio.loop = !/-[12]$/.test(id) || id.startsWith('ring')
    audio.src = this.root + id + '.m4a'
    const gain = c.createGain()
    gain.gain.value = 0
    c.createMediaElementSource(audio).connect(gain)
    gain.connect(this.sound.music)
    const deck = { id, audio, gain }
    audio.onerror = () => {
      this.failed.add(id)
      this.drop(id)
    }
    audio.onended = () => {
      this.turn++
      if (this.now === id) this.now = null
    }
    this.decks.set(id, deck)
    return deck
  }
  drop(id) {
    const deck = this.decks.get(id)
    if (!deck) return
    this.decks.delete(id)
    clearTimeout(deck.rest)
    deck.audio.onerror = deck.audio.onended = null
    deck.audio.pause()
    deck.audio.removeAttribute('src')
    deck.audio.load()
    deck.gain.disconnect()
    if (this.now === id) this.now = null
  }
  // Returns true while the recording owns the music, so the synth stays out of the way.
  want(id) {
    if (!this.sound.ctx || !this.sound.active) id = null
    if (id && this.failed.has(id)) id = null
    if (id === this.now) return !!id
    const at = this.sound.ctx?.currentTime ?? 0
    const last = this.decks.get(this.now)
    this.now = id
    if (last) {
      last.gain.gain.cancelScheduledValues(at)
      last.gain.gain.setTargetAtTime(0, at, 0.22)
      clearTimeout(last.rest)
      last.rest = setTimeout(() => last.audio.pause(), 1200)
    }
    if (!id) return false
    const deck = this.deck(id)
    clearTimeout(deck.rest)
    if (deck.audio.ended) deck.audio.currentTime = 0
    deck.gain.gain.cancelScheduledValues(at)
    deck.gain.gain.setTargetAtTime(level[id] ?? 0.7, at, last ? 0.35 : 0.12)
    deck.audio.play().catch((e) => {
      // A blocked play waits for the next tap. Anything else falls back to the synth.
      if (this.now === id) this.now = null
      if (e.name !== 'NotAllowedError' && e.name !== 'AbortError') this.failed.add(id)
    })
    for (const key of this.decks.keys()) {
      if (this.decks.size <= 4) break
      if (key !== id && key !== last?.id) this.drop(key)
    }
    return true
  }
}
