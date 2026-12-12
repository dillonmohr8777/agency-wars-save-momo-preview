import test from 'node:test'
import assert from 'node:assert/strict'
import { readMedia } from '../tools/media.js'
import { fleet, models, revs } from '../src/fleet.js'
import { fresh, loadSave, start } from '../src/game.js'
import { moveRegion } from '../src/travel.js'
async function inspect(name) {
  const b = await readMedia('assets/' + name + '.glb')
  assert.equal(b.readUInt32LE(8), b.length)
  const g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)))
  for (const image of g.images || []) assert.ok(image.bufferView != null && !image.uri)
  return g
}
test('Seven distinct vehicle models include four rolling assemblies and independent brake calipers', async () => {
  const counts = new Set()
  for (const model of fleet) {
    const g = await inspect('agency/' + model)
    const faces = g.meshes
      .flatMap((m) => m.primitives)
      .reduce((s, p) => s + g.accessors[p.indices].count / 3, 0)
    counts.add(faces)
    assert.ok(faces > 12000)
    if (model === 'vantage') {
      assert.ok(faces > 100000)
      for (let j = 0; j < 4; j++) {
        const wheel = g.nodes.find((n) => n.name === 'Wheel' + j),
          brake = g.nodes.find((n) => n.name === 'Brake' + j)
        assert.deepEqual(wheel.translation, brake.translation)
        assert.equal(wheel.translation[2] > 0, j < 2)
        assert.equal(wheel.translation[0] > 0, j % 2 === 0)
      }
      for (const tag of ['Lacquer', 'Glass', 'RearLight', 'Beam', 'Caliper', 'Alloy'])
        assert.ok(g.materials.some((m) => m.name === tag))
    } else {
      const meta = g.nodes[0].extras
      assert.ok(meta.wheels[0] > 0 && meta.wheels[1] < 0 && meta.radius > 0.29)
    }
  }
  assert.equal(counts.size, 7)
  assert.equal(models.length, 7)
})
test('The new founder has a separately baked surface and no reference files', async () => {
  const g = await inspect('characters/team-dillon')
  assert.deepEqual(
    g.images.map((i) => i.name),
    ['Twill • warp and weft', 'Founder surface', 'Brushed twill normal'],
  )
  assert.equal(g.skins[0].joints.length, 24)
  assert.equal(g.meshes[1].name, 'Dillon sculpt')
  assert.ok(g.materials.find((m) => m.name === 'Chestnut curls'))
  assert.ok(g.materials.find((m) => m.name === 'Neck'))
  assert.ok(!JSON.stringify(g).includes('/Users/'))
})
test('Garage choices migrate older saves, direct Drive leaves story progress in place', () => {
  const old = fresh()
  delete old.model
  const save = loadSave(JSON.stringify(old))
  assert.equal(save.model, 0)
  for (const [i] of models.entries()) {
    save.model = i
    assert.equal(loadSave(JSON.stringify(save)).model, i)
  }
  assert.equal(loadSave(JSON.stringify({ ...save, model: 7 })), null)
  const s = start(save, null, 'drive')
  assert.ok(s.metro && s.startDriving)
  s.car = true
  s.tiles = [{ x: 0, z: 0, ox: 0, oz: 0, buildings: [], roads: [], water: [], elev: Array(25).fill(0) }]
  Object.assign(s.p, { x: 90, z: 90 })
  for (let i = 0; i < 80; i++) moveRegion(s, 1 / 60, { z: -1, x: 0.2 })
  assert.ok(s.p.speed > 15 && s.p.steering > 0)
  moveRegion(s, 1 / 60, { z: 1 })
  assert.ok(s.p.braking)
  assert.equal(revs(-1).gear, 'R')
  assert.equal(revs(0).gear, 'N')
  assert.ok(revs(23).gear > revs(6).gear)
  assert.equal(s.save.step, 0)
})
