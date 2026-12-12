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
  function moves(i) {
    // Empty morph channels are valid glTF. A sparse channel carries only its changed vertices.
    const a = g.accessors[i]
    if (a.sparse) {
      assert.ok(a.sparse.count > 0 && a.sparse.count <= a.count)
      assert.ok(chunk(a.sparse.indices.bufferView).length >= a.sparse.count)
      const values = chunk(a.sparse.values.bufferView)
      assert.equal(values.length, a.sparse.count * 12)
      return values.some((v) => v !== 0)
    }
    return a.bufferView != null && bytes(i).some((v) => v !== 0)
  }
  const prim = g.meshes[g.nodes.find((n) => n.mesh === 0).mesh].primitives[0]
  const texture = g.materials[prim.material].pbrMetallicRoughness.baseColorTexture.index
  return { g, bytes, moves, prim, suit: chunk(g.images[g.textures[texture].source].bufferView) }
}

test('Dillon has a dedicated field kit, expressive face and unique geometry on the shared movement rig', async () => {
  const [d, s, m] = await Promise.all(['dillon', 'sean', 'mac'].map(model))
  const [kit, head] = d.g.meshes
  assert.notDeepEqual(d.prim, s.prim)
  assert.ok(!d.suit.equals(s.suit))
  assert.ok(!d.bytes(d.prim.attributes.POSITION).equals(s.bytes(s.prim.attributes.POSITION)))
  assert.ok(kit.primitives.length >= 4)
  assert.deepEqual(kit.extras.targetNames, ['Fist'])
  assert.deepEqual(head.extras.targetNames, ['Smile', 'Focus', 'Blink'])
  for (const [mesh, n] of [
    [kit, 1],
    [head, 3],
  ]) {
    const active = new Set()
    for (const prim of mesh.primitives) {
      assert.equal(prim.targets.length, n)
      for (const [index, target] of prim.targets.entries()) {
        const delta = target.POSITION
        assert.equal(d.g.accessors[delta].count, d.g.accessors[prim.attributes.POSITION].count)
        if (d.moves(delta)) active.add(index)
      }
    }
    assert.equal(active.size, n)
  }
  assert.ok(d.g.materials.some((m) => /leather/i.test(m.name)))
  assert.ok(d.g.images.every((i) => i.bufferView != null && !i.uri))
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
