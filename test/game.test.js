import test from 'node:test'
import assert from 'node:assert/strict'
import { readMedia } from '../tools/media.js'
import { story, gigs, modes } from '../src/story.js'
import { fresh, loadSave, start, tick, tile, settle, buy, hurdles, cards } from '../src/game.js'
import { power, dist, S } from '../src/city.js'
import { input, replay } from './driver.js'

test('44 chapters, four acts, 273 story stages, 40 optional jobs', () => {
  assert.equal(story.length, 44)
  assert.equal(story.flatMap((j) => j.steps).length, 273)
  assert.equal(gigs.length, 40)
  assert.equal(new Set(story.map((j) => j.act)).size, 4)
  assert.equal(new Set(cards.map(JSON.stringify)).size, 75)
  assert.deepEqual(
    new Set([...story, ...gigs].flatMap((j) => j.steps.map((b) => b.kind))),
    new Set(Object.keys(modes)),
  )
  for (const [mission, job] of story.entries()) {
    assert.ok(job.brief && job.wrap)
    for (const [step, beat] of job.steps.entries()) {
      const state = start({ ...fresh(), mission, step })
      assert.ok(beat.title.length > 0 && beat.amount > 0)
      if (state.route) {
        assert.equal(state.route.length, state.n + 1)
        for (const [i, q] of state.route.entries()) {
          assert.ok(q.x >= 0 && q.z >= 0 && q.x <= 16 * S && q.z <= 16 * S)
          if (i > 0) {
            const a = state.route[i - 1]
            assert.ok((q.x === a.x || q.z === a.z) && dist(q, a) >= S)
          }
        }
      }
      if (state.walls) for (const pad of state.pads) assert.equal(state.walls[pad.z / 5][pad.x / 5], 0)
    }
  }
})
test('every wire puzzle is solvable and a partially turned board resumes', () => {
  for (const [mission, j] of story.entries())
    for (const [step, b] of j.steps.entries())
      if (b.kind === 'P') {
        const save = { ...fresh(), mission, step }
        const s = start(save)
        tile(s, 0)
        save.mark = s.checkpoint
        assert.deepEqual(start(loadSave(JSON.stringify(save))).puzzle.board, s.puzzle.board)
        while (!s.result) {
          const q = s.puzzle
          assert.equal(power(q.goal, q.n).size, q.n * q.n)
          for (let i = 0; i < q.n * q.n * 4 && !s.result && s.puzzle === q; i++) tile(s, 0, true)
          assert.ok(s.result || q !== s.puzzle)
        }
        assert.equal(s.result, 'won')
      }
})
test('opening with straight forward input and checkpoint restore, no duplicate payouts', () => {
  const a = fresh(),
    s = start(a)
  for (let i = 0; i < 220; i++) tick(s, 1 / 60, { z: -1 })
  assert.equal(s.result, 'won')
  settle(s)
  settle(s)
  assert.equal(a.step, 1)
  assert.equal(a.coins, 55)
  const b = start(loadSave(JSON.stringify(a)))
  assert.equal(b.k, 'B')
  for (let i = 0; i < 3600 && !b.checkpoint; i++) tick(b, 1 / 60, input(b, {}, 1 / 60))
  assert.ok(b.checkpoint)
  a.mark = b.checkpoint
  const c = start(loadSave(JSON.stringify(a)))
  assert.equal(c.idx, 1)
  assert.equal(c.foes.length, 3)
  c.p.health = 1
  for (let i = 0; i < 700; i++) tick(c, 1 / 60)
  assert.ok(c.result && c.result !== 'won')
  settle(c)
  assert.equal(c.save.step, 1)
  assert.equal(c.save.tries, 1)
  assert.equal(start(c.save).idx, 1)
})
test('driving, night shift and rhythm checkpoints, crew and upgrades round trip', () => {
  const a = fresh()
  a.coins = 300
  assert.equal(buy(a, 0), true)
  assert.equal(a.coins, 50)
  assert.equal(buy(a, 2), false)
  for (const kind of ['G', 'L', 'F', 'M', 'U', 'J']) {
    a.mission = story.findIndex((j) => j.steps.some((b) => b.kind === kind))
    a.step = story[a.mission].steps.findIndex((b) => b.kind === kind)
    const s = start(a),
      memory = {}
    for (let j = 0; j < 6000 && !s.checkpoint; j++) tick(s, 1 / 60, input(s, memory, 1 / 60))
    assert.ok(s.checkpoint, kind)
    a.mark = s.checkpoint
    const b = start(loadSave(JSON.stringify(a)))
    assert.equal(b.idx, 1)
    if (s.target) assert.deepEqual(s.target, b.target)
  }
})
test('free ride, theft, exit, job earnings and losses keep the main story separate', () => {
  const a = { ...fresh(), mission: 12, step: 1 },
    s = start(a, null, true)
  tick(s, 0.016, { action: true })
  assert.ok(s.car)
  tick(s, 0.016, { action: true })
  assert.ok(!s.car)
  const job = { index: 0, step: 0, tries: 0, clock: 0 }
  const side = start(a, job)
  side.result = 'won'
  settle(side)
  assert.equal(job.step, 1)
  assert.equal(a.step, 1)
  assert.equal(a.mission, 12)
  assert.equal(Object.keys(a.scores).length, 0)
  assert.equal(loadSave('bad'), null)
  assert.equal(loadSave(JSON.stringify({ ...a, mission: 99 })), null)
  assert.equal(loadSave(JSON.stringify({ ...a, mark: { seed: 1, idx: 1, elapsed: 'bad' } })), null)
})
test('cast and vehicles are local, rigged models include animation clips', async () => {
  for (const name of [
    'momo',
    'team-dillon',
    'team-sean',
    'team-mac',
    'rival-influencer',
    'rival-lanyard-bro',
    'rival-crownline-boss',
    'rival-growth-hacker',
    'rival-deck-consultant',
    'rival-circle-back',
  ]) {
    const f = await readMedia('assets/characters/' + name + '.glb')
    assert.equal(f.readUInt32LE(8), f.length)
    const gltf = JSON.parse(f.subarray(20, 20 + f.readUInt32LE(12)))
    assert.ok(gltf.skins.length && gltf.animations.some((c) => c.name === 'Walk'))
  }
  for (const name of ['sedan', 'van']) {
    const f = await readMedia('assets/agency/' + name + '.glb')
    assert.equal(f.readUInt32LE(8), f.length)
  }
})
test('illustrations and fonts resolve to media rather than pointers', async () => {
  for (const path of [
    'cover.webp',
    'acts.webp',
    'fonts/title.woff2',
    'fonts/label.woff2',
    'fonts/body.woff2',
  ]) {
    const data = await readMedia('assets/' + path)
    assert.equal(data.subarray(0, 4).toString(), path.endsWith('webp') ? 'RIFF' : 'wOF2')
  }
})
test('input replay plays every stage including retries through credits and all 40 gigs', () => {
  const { save, stages, fails } = replay()
  assert.equal(save.mission, 44)
  assert.equal(save.records.length, 44)
  assert.equal(Object.keys(save.scores).length, 40)
  assert.equal(stages.filter((s) => s[4] === 'won').length, 353)
  const storySeconds = stages.filter((s) => s[0] < 100).reduce((sum, s) => sum + s[3], 0)
  console.log({ storySeconds, allSeconds: save.time, retries: fails.length })
  assert.ok(storySeconds > 8 * 3600 && storySeconds < 10 * 3600)
})

test('a hurdle can time out a race but never charges time in the first chapter', () => {
  const first = start({ ...fresh(), step: 3 })
  const race = start({ ...fresh(), mission: 3, step: 0 })
  for (const s of [first, race]) {
    const { x, z } = hurdles(s)[0]
    Object.assign(s.p, { x, z })
    if (s === race) s.clock = 2
    tick(s, 1 / 60)
  }
  assert.match(race.result, /Out of time/)
  assert.equal(first.clock, 0)
  assert.ok(!first.result)
})
