// Writes the open-world city as plain triangles for the light bake. Uses the game's
// own block builder, so the bake lines up with what the player sees.
//   node city.bundle.mjs <out dir>
import { writeFileSync, mkdirSync } from 'node:fs'
const quiet = { addEventListener() {}, removeEventListener() {}, setAttribute() {}, style: {} }
globalThis.document ??= { createElementNS: () => ({ ...quiet }), createElement: () => ({ ...quiet }) }
globalThis.self ??= globalThis
const T = await import('../../vendor/three.js')
const { Blocks } = await import('../../src/blocks.js')
const art = await import('../../src/brickside-art.js')
export const FIRST = -2,
  COUNT = 20
const dir = process.argv[2] || '.'
mkdirSync(dir, { recursive: true })
// Signs live in atlas slots that only exist in a browser. Mark them with their own band.
for (let i = 0; i < 40; i++) art.lettering[i] = [0, 0.06, 0.1, 0.09]
for (let i = 0; i < 34; i++) art.blades[i] = [0, 0.06, 0.1, 0.09]
for (let i = 0; i < 3; i++) art.blooms[i] = [0, 0.001, 0.1, 0.05]
const blocks = new Blocks(new T.Group())
blocks.facade = new T.MeshLambertMaterial()
const pos = [],
  tri = [],
  rgb = [],
  tag = []
let base = 0,
  drawn = 0
for (let i = FIRST; i < FIRST + COUNT; i++)
  for (let j = FIRST; j < FIRST + COUNT; j++) {
    const group = blocks.build(i, j, true, null)
    drawn++
    for (const m of group.children) {
      if (m.isInstancedMesh) continue
      const g = m.geometry,
        p = g.attributes.position,
        c = g.attributes.color,
        uv = g.attributes.uv,
        fx = g.attributes.effect
      const x = i * 82,
        z = j * 82
      const P = new Float32Array(p.count * 3)
      for (let k = 0; k < p.count; k++) {
        P[k * 3] = p.getX(k) + x
        P[k * 3 + 1] = p.getY(k)
        P[k * 3 + 2] = p.getZ(k) + z
      }
      const ix = g.index.array,
        n = ix.length / 3
      const I = new Uint32Array(ix.length),
        C = new Float32Array(n * 3),
        K = new Float32Array(n * 3)
      for (let t = 0; t < n; t++) {
        const a = ix[t * 3]
        for (let e = 0; e < 3; e++) I[t * 3 + e] = ix[t * 3 + e] + base
        C[t * 3] = c.getX(a)
        C[t * 3 + 1] = c.getY(a)
        C[t * 3 + 2] = c.getZ(a)
        // kind: 0 trim, 1 street, 2 painted facade, 3 lamp
        K[t * 3] = fx?.getX(a) === 2 ? 3 : uv ? 2 : m.material === blocks.street ? 1 : 0
        if (uv) {
          let u = 0,
            v = 0
          for (let e = 0; e < 3; e++) {
            u += uv.getX(ix[t * 3 + e]) / 3
            v += uv.getY(ix[t * 3 + e]) / 3
          }
          K[t * 3 + 1] = u
          K[t * 3 + 2] = v
        }
      }
      base += p.count
      pos.push(P)
      tri.push(I)
      rgb.push(C)
      tag.push(K)
    }
    blocks.release(group)
  }
const save = (name, list, Type) => {
  const all = new Type(list.reduce((n, a) => n + a.length, 0))
  let at = 0
  for (const a of list) {
    all.set(a, at)
    at += a.length
  }
  writeFileSync(dir + '/' + name + '.bin', Buffer.from(all.buffer))
  return all.length
}
const info = {
  first: FIRST,
  count: COUNT,
  blocks: drawn,
  vertices: save('pos', pos, Float32Array) / 3,
  triangles: save('tri', tri, Uint32Array) / 3,
}
save('rgb', rgb, Float32Array)
save('tag', tag, Float32Array)
writeFileSync(dir + '/info.json', JSON.stringify(info))
console.log(info)
