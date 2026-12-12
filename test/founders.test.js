import test from 'node:test'
import assert from 'node:assert/strict'
import { readMedia } from '../tools/media.js'

async function model(id) {
  const file = await readMedia('assets/characters/team-' + id + '.glb')
  const end = 20 + file.readUInt32LE(12)
  const g = JSON.parse(file.subarray(20, end))
  const chunk = (i) => {
    const { byteOffset = 0, byteLength } = g.bufferViews[i]
    return file.subarray(end + 8 + byteOffset, end + 8 + byteOffset + byteLength)
  }
  const bytes = (i) => chunk(g.accessors[i].bufferView)
  const prim = g.meshes[g.nodes.find((n) => n.mesh === 0).mesh].primitives[0]
  const texture = g.materials[prim.material].pbrMetallicRoughness.baseColorTexture.index
  return { g, bytes, prim, suit: chunk(g.images[g.textures[texture].source].bufferView) }
}

test('Dillon and Sean share the same detailed suit and rig, with independently modeled heads', async () => {
  const [d, s, m] = await Promise.all(['dillon', 'sean', 'mac'].map(model))
  assert.deepEqual(d.prim, s.prim)
  assert.ok(d.suit.equals(s.suit))
  for (const i of [s.prim.indices, ...Object.values(s.prim.attributes)])
    assert.ok(d.bytes(i).equals(s.bytes(i)))
  assert.deepEqual(d.g.skins[0].joints, s.g.skins[0].joints)
  assert.equal(s.g.skins[0].joints.length, 24)
  for (const i of s.g.skins[0].joints) assert.deepEqual(d.g.nodes[i], s.g.nodes[i])
  const inv = s.g.skins[0].inverseBindMatrices
  assert.ok(d.bytes(inv).equals(s.bytes(inv)))
  assert.deepEqual(d.g.animations, s.g.animations)
  for (const clip of s.g.animations)
    for (const sampler of clip.samplers) {
      assert.ok(d.bytes(sampler.input).equals(s.bytes(sampler.input)))
      assert.ok(d.bytes(sampler.output).equals(s.bytes(sampler.output)))
    }
  const faces = [d, s, m].map((a) => a.bytes(a.g.meshes[1].primitives[0].attributes.POSITION))
  assert.ok(!faces[0].equals(faces[1]) && !faces[0].equals(faces[2]))
  for (const a of [d, s, m]) {
    assert.equal(a.g.nodes.find((n) => n.mesh === 1).skin, 0)
    const max = Math.max(...a.g.meshes[1].primitives.map((p) => a.g.accessors[p.attributes.POSITION].max[1]))
    assert.ok(max > 1.78 && max < 1.84)
  }
})

test('The throat joins the collar, and animated weights stay normalized', async () => {
  for (const id of ['mac', 'sean', 'dillon']) {
    const { g, bytes } = await model(id)
    for (const prim of g.meshes.flatMap((m) => m.primitives)) {
      const { WEIGHTS_0: w, JOINTS_0: j } = prim.attributes
      const b = bytes(w),
        joint = bytes(j)
      const n = g.accessors[w].count
      const width = g.accessors[j].componentType === 5121 ? 1 : 2
      for (let v = 0; v < n; v++) {
        let sum = 0
        for (let k = 0; k < 4; k++) {
          const weight = b.readFloatLE((4 * v + k) * 4)
          assert.ok(weight >= -0.0001 && weight <= 1.0001, id)
          sum += weight
          if (weight > 0) assert.ok(joint.readUIntLE((4 * v + k) * width, width) < 24)
        }
        assert.ok(Math.abs(sum - 1) < 0.002, id + ' vertex ' + v)
      }
    }
    const join = g.meshes[1].primitives.find((p) => g.materials[p.material].name === 'Sculpted throat')
    if (id === 'sean' || id === 'mac') {
      assert.ok(join)
      const shape = g.accessors[join.attributes.POSITION]
      assert.ok(shape.min[1] < 1.447 && shape.max[1] > 1.546, id)
      assert.ok(shape.count > 10000)
    }
  }
})
