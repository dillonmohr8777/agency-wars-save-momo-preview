import assert from 'node:assert/strict'
import test from 'node:test'
import { fresh, loadSave, settle, start, tick } from '../src/game.js'
import { beginFight, validRecord } from '../src/brawl.js'
import { combatModel, fightingStyle } from '../src/fighters.js'
import { bearing, dist } from '../src/city.js'

const bout = (mode = 'ladder', round = 1, hero = 0, save = fresh()) =>
  beginFight(start(save, null, true), mode, round, hero)
const frame = (s, keys = {}) => tick(s, 1 / 60, keys)
const skipBanner = (s) => {
  while (s.arena.phase === 'intro') frame(s)
}
const list = (s) => s.events.filter((e) => e.type === 'impact').map((e) => e.move)
const drive = (s, keys) => {
  for (let i = 0; i < 60 * 128 && !s.result; i++) frame(s, keys(s, i))
}
function timed(s) {
  const p = s.p
  const f = s.foes.filter((x) => x.hp > 0).sort((a, b) => dist(a, p) - dist(b, p))[0]
  if (!f) return {}
  const danger = s.foes.some((u) => u.hp > 0 && u.wind > 0 && u.wind < 0.146 && dist(u, p) < u.radius)
  if (danger) return { guard: true, block: !p.holding }
  const theta = bearing(p, f),
    run = dist(p, f) > 1.38
  const heavy = p.step === 2 || f.guard || p.strike?.move === 'SkyKick'
  return {
    x: run ? Math.sin(theta) : 0,
    z: run ? -Math.cos(theta) : 0,
    hit: !heavy,
    heavy,
    special: p.hype === 100 && p.answer <= 0 && !p.strike?.landed,
  }
}

test('All arena and street opponents and the five campaign bosses use only the male combat roster', () => {
  const eligible = new Set([6, 7, 8])
  for (let i = 0; i < 6; i++) {
    assert.ok(eligible.has(combatModel(fightingStyle({}, { style: i }))))
    for (const mode of ['practice', 'ladder', 'survival']) {
      const s = bout(mode, i + 1)
      for (const f of s.foes) assert.ok(eligible.has(combatModel(fightingStyle(s, f))))
    }
  }
  for (let amount = 1; amount <= 5; amount++)
    assert.ok(eligible.has(combatModel(fightingStyle({ beat: { amount } }, { chief: true, style: 5 }))))
  for (const i of [null, '0', -1, 6, NaN, Infinity]) assert.throws(() => combatModel(i))
})

test('The full circuit is beatable with movement, links and timed defense. No double payment or campaign skip.', () => {
  const data = fresh()
  data.mission = 3
  data.step = 1
  let parries = 0
  for (let round = 1; round <= 6; round++) {
    const s = bout('ladder', round, 0, data)
    drive(s, timed)
    assert.equal(s.result, 'won', 'Round ' + round)
    parries += s.arena.parries
    assert.ok(s.arena.score >= s.arena.bonus && s.arena.air >= 1)
    const before = data.coins
    settle(s)
    settle(s)
    assert.equal(data.coins - before, 45 + round * 25)
    assert.equal(s.save.mission, 3)
    assert.equal(s.save.step, 1)
    assert.equal(loadSave(JSON.stringify(data)).fights.cleared, 2 ** round - 1)
  }
  const wallet = data.coins
  const replay = bout('ladder', 1, 0, data)
  drive(replay, timed)
  settle(replay)
  assert.equal(data.coins, wallet)
  assert.ok(parries > 0)
})
test('Practice can chain a launcher, air follow-up, ground slam and Momo without spending or altering a checkpoint', () => {
  const s = bout('practice')
  skipBanner(s)
  for (const [key, move] of [
    ['hit', 'Jab'],
    ['hit', 'Cross'],
    ['heavy', 'Uppercut'],
    ['hit', 'SkyKick'],
    ['heavy', 'Meteor'],
    ['special', 'Nova'],
  ]) {
    for (let n = 0; n < 120 && !list(s).includes(move); n++) frame(s, { [key]: true })
    assert.ok(list(s).includes(move), move)
  }
  assert.ok(s.arena.air >= 2)
  assert.equal(s.save.coins, 0)
  assert.equal(s.save.fights.wins, 0)
  assert.equal(s.save.mark, null)
})
test('A late guard awards a reversal. Holding one attack does not clear the champion.', () => {
  const s = bout()
  skipBanner(s)
  for (let i = 0; i < 200 && s.arena.parries === 0; i++)
    frame(s, s.foes[0].wind > 0 && s.foes[0].wind < 0.145 ? { block: true, guard: true } : {})
  assert.equal(s.arena.parries, 1)
  for (let i = 0; i < 20; i++) frame(s, { hit: true })
  assert.ok(list(s).includes('Counter'))
  const champ = bout('ladder', 6)
  drive(champ, () => ({ heavy: true }))
  assert.equal(champ.result, 'lost')
  settle(champ)
  assert.equal(champ.save.coins, 0)
})
test('Health, airborne coordinates and record data remain valid at high frame rates and on a loss', () => {
  for (let hero = 0; hero < 4; hero++) {
    const s = bout('survival', 4, hero)
    for (let i = 0; i < 7200 && !s.result; i++) {
      tick(s, 1 / 120, { jump: i % 80 === 0, hit: i % 15 === 0, dodge: i % 120 === 0, heavy: i % 55 === 0 })
      for (const a of [s.p, ...s.foes]) assert.ok([a.x, a.y, a.z, a.yaw].every(Number.isFinite))
    }
    assert.ok(validRecord(s.save.fights))
    assert.equal(s.save.mission, 0)
  }
  for (const key of ['wins', 'survival', 'step', 'chain', 'cleared', 'high']) {
    const save = bout().save
    save.fights[key] = -1
    assert.equal(loadSave(JSON.stringify(save)), null)
  }
})
