import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { Score } from '../src/score.js'
import { lineId } from '../src/voice.js'
import { start, fresh } from '../src/game.js'
import { startFrequency, hubs } from '../src/frequency.js'
import { routes, startFlight, mailTick } from '../src/windways.js'

// Plays by Safari's rule: an element may only start inside a tap, until a tap has started it once.
let tapping = false,
  missing = new Set()
class SafariAudio {
  paused = true
  ended = false
  readyState = 0
  allowed = false
  set src(v) {
    this.url = v
    this.readyState = 4
    this.paused = true
    if ([...missing].some((m) => v.includes(m))) queueMicrotask(() => this.onerror?.())
  }
  play() {
    if (tapping) this.allowed = true
    if (!this.allowed) return Promise.reject(Object.assign(Error('tap first'), { name: 'NotAllowedError' }))
    this.paused = false
    return Promise.resolve()
  }
  pause() {
    this.paused = true
  }
}
const settle = () => new Promise((r) => setTimeout(r, 0))
function studio() {
  globalThis.Audio = SafariAudio
  missing = new Set()
  const node = () => ({
    gain: { value: 0, cancelScheduledValues() {}, setTargetAtTime() {} },
    connect: (n) => n,
  })
  const ctx = { currentTime: 0, createGain: node, createMediaElementSource: node }
  const sound = { ctx, music: node(), active: true }
  const score = new Score(sound)
  const tap = async () => {
    tapping = true
    score.unlock()
    tapping = false
    await settle()
  }
  return { score, ctx, tap }
}

test('One tap on the title is enough for every later song on an iPhone', async () => {
  const { score, ctx, tap } = studio()
  await tap()
  for (const cue of ['title', 'wmom-1', 'brawl', 'wmom-1', 'below', 'ring-1', 'title']) {
    ctx.currentTime += 5
    assert.equal(score.want(cue), true, cue)
    await settle()
    assert.equal(score.want(cue), true, cue + ' a frame later')
    assert.equal(score.deck.audio.paused, false, cue + ' is not playing')
    assert.ok(score.deck.audio.url.endsWith(cue + '.m4a'))
  }
  assert.equal(score.decks.length, 2, 'New elements would need new taps')
})
test('A blocked song never silences the synth, and the next tap starts it', async () => {
  const { score, ctx } = studio()
  score.want('wmom-1')
  await settle()
  assert.equal(score.want('wmom-1'), false)
  tapping = true
  score.unlock()
  tapping = false
  await settle()
  ctx.currentTime += 0.1
  assert.equal(score.want('wmom-1'), true)
  assert.equal(score.deck.audio.paused, false)
})
test('A blocked song is not retried on every frame', async () => {
  const { score, ctx } = studio()
  const play = SafariAudio.prototype.play
  let asks = 0
  SafariAudio.prototype.play = function () {
    if (!this.url.startsWith('data:')) asks++
    return play.call(this)
  }
  for (let i = 0; i < 300; i++) {
    ctx.currentTime += 1 / 60
    score.want('brawl')
    await settle()
  }
  SafariAudio.prototype.play = play
  assert.ok(asks <= 5, asks + ' attempts in five seconds')
})
test('A missing file hands its mode to the synth and leaves the others alone', async () => {
  const { score, tap } = studio()
  await tap()
  missing.add('trail')
  score.want('trail')
  await settle()
  assert.equal(score.want('trail'), false)
  assert.equal(score.want('flight'), true)
})
test('Music comes back after a phone call and after a pause menu', async () => {
  const { score, ctx, tap } = studio()
  await tap()
  score.want('night-1')
  await settle()
  const { deck } = score
  deck.audio.pause()
  ctx.currentTime += 2
  score.want('night-1')
  await settle()
  assert.equal(deck.audio.paused, false, 'Stayed off after a call')
  score.want(null)
  score.want('night-1')
  await settle()
  assert.equal(score.deck, deck, 'Resuming should pick up the same song, not restart it')
})
test('Street songs take turns, scene songs repeat', async () => {
  const { score, tap } = studio()
  await tap()
  score.want('wmom-1')
  assert.equal(score.deck.audio.loop, false)
  score.deck.audio.onended()
  assert.equal(score.turn, 1)
  score.want('wmom-1', true)
  assert.equal(score.deck.audio.loop, true, 'An ending must not fall silent')
  score.want('ring-2')
  assert.equal(score.deck.audio.loop, true)
})
test('Every air mail route speaks its launch, letters and reply, first run and replay', () => {
  for (const [d, route] of routes.entries()) {
    const s = startFrequency(start(fresh(), null, true))
    s.save.frequency.power[d] = true
    for (const replay of [false, true]) {
      Object.assign(s.p, { x: hubs[d].relay.x, z: hubs[d].relay.z, y: 0 })
      s.events.length = 0
      const heard = []
      const shown = startFlight(s, d, true)
      if (!replay) heard.push(shown)
      assert.ok(s.mail, route.title + ' did not launch: ' + shown)
      for (let i = 0; i < 4000 && s.mail; i++) {
        const gate = s.mail.gates[s.mail.index]
        Object.assign(s.p, { x: gate.x, z: gate.z, y: gate.y ?? s.p.y })
        mailTick(s, 1 / 60, {})
        for (const e of s.events.splice(0)) if (e.said) heard.push(e.said)
      }
      assert.ok(!s.mail, route.title + ' never finished')
      if (!replay) assert.ok(heard.includes(route.launch))
      assert.ok(heard.includes(route.reply), route.title + ' reply')
      assert.ok(heard.length >= 4, route.title + ' only spoke ' + heard.length)
      for (const said of heard) {
        const parts = said.split(' • ')
        assert.equal(parts.length, 2)
        assert.ok(existsSync('assets/voice/' + lineId(...parts) + '.m4a'), said)
      }
    }
  }
})
