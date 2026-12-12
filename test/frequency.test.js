import test from 'node:test'
import assert from 'node:assert/strict'
import { start, fresh, tick, loadSave } from '../src/game.js'
import {
  startFrequency,
  tune,
  chooseSide,
  validFrequency,
  hasBackers,
  arrive,
  canSign,
} from '../src/frequency.js'
import { relayHint, startRelay, turnRelay, solvedRelay } from '../src/tuning.js'
import { marketAction, marketTick } from '../src/market.js'
import { startFlight } from '../src/windways.js'

const enter = (save) => startFrequency(start(save, null, true))
const walk = (s, k, n) => {
  for (let i = 0; i < n; i++) tick(s, 1 / 60, k)
}
function align(s, d) {
  const f = s.save.frequency
  let steps = 0
  while (!f.power[d]) {
    assert.ok(steps++ < 10)
    tune(s, d, relayHint(d, f.dials[d]))
  }
  assert.equal(tune(s, d, 1), false)
}

test('Legacy slots start outside the RPG. Salvage, market and district progress resume independently.', () => {
  const original = fresh()
  original.mission = 12
  original.step = 1
  original.coins = 370
  const old = loadSave(JSON.stringify(original))
  assert.equal(old.frequency, undefined)
  const s = enter(old)
  walk(s, { z: -1 }, 166)
  assert.equal(s.field.near.kind, 'shop')
  assert.equal(s.field.near.d, 0)
  assert.equal(old.frequency.market.stock[0], 2)
  const current = old.coins
  marketAction(old, 0, 'make0')
  assert.equal(old.frequency.market.mods.glide, 1)
  marketAction(old, 0, 'take0')
  assert.equal(old.frequency.market.freight.to, 1)
  marketAction(old, 1, 'deliver')
  const delivered = old.coins
  assert.ok(delivered > current)
  marketAction(old, 1, 'deliver')
  assert.equal(old.coins, delivered)
  marketAction(old, 1, 'deed')
  assert.equal(old.frequency.market.owned[1], 1)
  marketTick(old, 180)
  assert.ok(old.frequency.market.tills[1] > 0)
  const restored = loadSave(JSON.stringify(old))
  assert.deepEqual(restored, old)
  const next = enter(restored)
  assert.equal(next.p.z, s.p.z)
  assert.equal(next.save.coins, old.coins)
  assert.equal(restored.mission, 12)
  assert.equal(restored.step, 1)
})
test('Every gear state has a route to power, and the three endings change standing and persist', () => {
  for (let d = 0; d < 5; d++) {
    assert.ok(!solvedRelay(d, startRelay(d)))
    for (let index = 0; index < 64; index++) {
      const v = [index & 3, (index >> 2) & 3, (index >> 4) & 3]
      for (let m = 0; m < 10 && !solvedRelay(d, v); m++) turnRelay(d, v, relayHint(d, v))
      assert.ok(solvedRelay(d, v))
    }
  }
  for (const i of [0, 1, 2]) {
    const s = enter(fresh()),
      f = s.save.frequency
    for (let d = 0; d < 5; d++) {
      assert.equal(canSign(s.save, d), false)
      f.met[d] = true
      align(s, d)
      if (d === 1) {
        assert.equal(canSign(s.save, d), false)
        f.tapes[0] = true
      }
      if (d === 2) {
        assert.equal(canSign(s.save, d), false)
        marketAction(s.save, d, 'make0')
      }
      if (d === 3) {
        assert.equal(canSign(s.save, d), false)
        s.save.visits.push(0)
      }
      assert.equal(canSign(s.save, d), true)
      const choice = d === 4 ? i : d % 3
      assert.ok(chooseSide(s, d, choice))
      assert.equal(chooseSide(s, d, choice), false)
      assert.ok(validFrequency(f))
    }
    const loaded = loadSave(JSON.stringify(s.save))
    assert.equal(loaded.frequency.ending, ['commons', 'underground', 'syndicate'][i])
    assert.ok(loaded.frequency.market.rep[i] > 0)
    assert.equal(loaded.mission, 0)
  }
})
test('The air post requires a physical powered station. A delivery can be flown with jump and forward.', () => {
  const s = enter(fresh())
  startFlight(s, 0)
  assert.ok(!s.mail)
  align(s, 0)
  startFlight(s, 0)
  assert.ok(!s.mail)
  walk(s, { z: -1 }, 415)
  assert.equal(s.field.near.kind, 'relay')
  startFlight(s, 0, false)
  assert.ok(s.mail)
  for (let t = 0; t < 2400 && s.mail; t++) tick(s, 1 / 60, { jumpHeld: true, jump: t === 0, z: -1 })
  assert.equal(s.save.frequency.mail?.[0], -1)
  assert.ok(!s.mail)
  assert.ok(loadSave(JSON.stringify(s.save)))
})
test('Corrupt nested RPG data cannot become a playable slot', () => {
  const s = enter(fresh()),
    f = s.save.frequency
  assert.equal(hasBackers(f, 2), false)
  arrive(s, 2)
  for (const mutate of [
    (f) => (f.dials[1][0] = -3),
    (f) => (f.market.owned[0] = 4),
    (f) => (f.pos.z = 2e23),
    (f) => (f.skills[0] = 20),
    (f) => (f.market.rep[2] = 101),
    (f) => (f.ending = 'commons'),
    (f) => (f.runners = [1, 2, 9]),
    (f) => (f.mail = [0, 0, 0, 0, -7]),
    (f) => (f.below = { cleared: [true, true, true] }),
    (f) => (f.market.freight = { from: 0, to: 0 }),
    (f) => (f.choices[0] = 1),
    (f) => (f.power[2] = true),
  ]) {
    const copy = structuredClone(s.save)
    mutate(copy.frequency)
    assert.equal(loadSave(JSON.stringify(copy)), null)
  }
})
