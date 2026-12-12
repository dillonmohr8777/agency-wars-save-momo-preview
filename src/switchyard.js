import * as T from '../vendor/three.js'
import { startRelay } from './tuning.js'
export { startRelay, validRelay, turnRelay, solvedRelay, relayHint, relayInfo } from './tuning.js'

const letters = ['A', 'B', 'C']
const quarter = Math.PI / 2
const pitch = 0.412,
  centre = 1.28
const teal = 0x116b71,
  blue = 0x06323d,
  bronze = 0x95502c,
  brass = 0xe59d53
const wire = 0x121f29,
  ivory = 0xffefc8,
  steel = 0x60747a

// Three sheet-metal folds meet a quarter-round at each corner.
function folded(w, h, d, r) {
  const g = new T.BoxGeometry(2, 2, 2, 5, 5, 5)
  const { position, normal } = g.attributes
  const n = new T.Vector3()
  const bend = (x) => Math.sign(x) * Math.max(0, (Math.abs(x) - 0.2) / 0.8)
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i)
    n.set(bend(x), bend(y), bend(z)).normalize()
    normal.setXYZ(i, n.x, n.y, n.z)
    position.setXYZ(
      i,
      Math.sign(x) * (w / 2 - r) + r * n.x,
      Math.sign(y) * (h / 2 - r) + r * n.y,
      Math.sign(z) * (d / 2 - r) + r * n.z,
    )
  }
  return g
}

// All five stations share the same enamel casting. Only the serial plate,
// rotating needles and signal lamps need independent state.
function buildParts(draw) {
  const parts = []
  function put(g, x, y, z, color, rx = 0, ry = 0, rz = 0) {
    if (rx) g.rotateX(rx)
    if (ry) g.rotateY(ry)
    if (rz) g.rotateZ(rz)
    g.translate(x, y, z)
    g.deleteAttribute('uv')
    const n = g.attributes.position.count
    const colors = new Float32Array(n * 3)
    const c = new T.Color(color)
    for (let i = 0; i < n; i++) c.toArray(colors, i * 3)
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    parts.push(g)
  }
  const slab = (x, y, z, w, h, d, r, color) => put(folded(w, h, d, r), x, y, z, color)
  const post = (x, y, z, r, h, color, top = r) => put(new T.CylinderGeometry(top, r, h, 16), x, y, z, color)
  const disc = (x, y, z, r, h, color, segments = 36) =>
    put(new T.CylinderGeometry(r, r, h, segments), x, y, z, color, quarter)
  const ring = (x, y, z, r, t, color) => put(new T.TorusGeometry(r, t, 6, 40), x, y, z, color)
  const cable = (pts, r, color) => {
    const path = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)))
    put(new T.TubeGeometry(path, 20, r, 7), 0, 0, 0, color)
  }
  draw({ put, slab, post, disc, ring, cable })
  const merged = T.mergeGeometries(parts)
  for (const p of parts) p.dispose()
  return merged
}

let cast
function hardware() {
  if (cast) return cast
  const casework = buildParts(({ slab, put, post, disc, cable, ring }) => {
    slab(0, 0.061, 0, 1.22, 0.12, 0.62, 0.028, 0x737772)
    slab(0, 0.158, 0, 0.87, 0.084, 0.403, 0.025, wire)
    slab(0, 0.472, 0, 0.731, 0.62, 0.34, 0.038, blue)
    slab(0, 0.436, 0.17, 0.56, 0.39, 0.044, 0.016, teal)
    for (const x of [-0.114, 0.114]) disc(x, 0.645, 0.174, 0.035, 0.029, wire, 12)
    for (let i = 0; i < 5; i++)
      put(new T.BoxGeometry(0.38, 0.017, 0.025), 0, 0.318 + i * 0.046, 0.201, wire, -0.28)
    slab(0, 0.779, 0, 1.227, 0.13, 0.395, 0.04, wire)
    slab(0, 1.21, 0, 1.306, 0.906, 0.454, 0.055, teal)
    slab(0, 1.266, 0.207, 1.267, 0.727, 0.055, 0.024, blue)
    slab(0, 1.675, 0, 1.34, 0.086, 0.517, 0.033, blue)
    slab(0, 1.707, 0, 1.296, 0.027, 0.481, 0.012, teal)
    for (const side of [-1, 1]) {
      const x = 0.626 * side
      post(side * 0.486, 0.134, 0.21, 0.035, 0.029, wire)
      post(side * 0.486, 0.134, -0.21, 0.035, 0.029, wire)
      slab(x, 1.247, -0.044, 0.057, 0.611, 0.277, 0.026, blue)
      for (let j = 0; j < 8; j++)
        put(new T.BoxGeometry(0.061, 0.019, 0.18), x, 1.054 + j * 0.056, -0.044, wire)
      cable(
        [
          [x * 0.79, 0.75, 0],
          [x * 0.86, 0.58, 0.047],
          [x * 0.89, 0.39, 0.097],
          [x * 0.715, 0.23, 0.155],
          [x * 0.536, 0.33, 0.124],
        ],
        0.027,
        wire,
      )
      cable(
        [
          [x * 0.56, 0.815, 0.225],
          [x * 0.58, 0.676, 0.255],
          [x * 0.37, 0.551, 0.248],
          [x * 0.18, 0.65, 0.174],
        ],
        0.014,
        wire,
      )
      // Raised pulls and a service panel on the reverse.
      slab(side * 0.305, 1.21, -0.224, 0.559, 0.716, 0.04, 0.017, blue)
      for (let j = 0; j < 7; j++)
        put(new T.BoxGeometry(0.399, 0.02, 0.026), side * 0.304, 1.273 + j * 0.041, -0.251, wire, 0.4)
    }
    for (const x of [-pitch, 0, pitch]) {
      disc(x, centre, 0.237, 0.199, 0.033, wire, 48)
      disc(x, centre, 0.269, 0.171, 0.029, 0x0a212c, 48)
      ring(x, centre, 0.278, 0.151, 0.004, steel)
      for (let j = 0; j < 24; j++) {
        const angle = (j * Math.PI) / 12,
          major = j % 6 === 0
        put(
          new T.BoxGeometry(major ? 0.017 : 0.006, major ? 0.03 : 0.014, 0.006),
          x - 0.134 * Math.sin(angle),
          centre + 0.134 * Math.cos(angle),
          0.286,
          major ? ivory : 0x80929a,
          0,
          0,
          angle,
        )
      }
      post(x, 1.807, -0.022, 0.078, 0.197, wire, 0.066)
      for (let j = 0; j < 4; j++) post(x, 1.747 + j * 0.041, -0.022, 0.091, 0.021, blue, 0.081)
    }
  })
  const metal = buildParts(({ slab, put, post, disc, cable, ring }) => {
    slab(0, 1.663, 0, 1.354, 0.022, 0.53, 0.01, brass)
    slab(0, 0.828, 0.223, 1.219, 0.024, 0.032, 0.01, bronze)
    for (const x of [-0.114, 0.114]) ring(x, 0.645, 0.191, 0.027, 0.008, brass)
    for (const side of [-1, 1]) {
      const x = side * 0.613
      for (const y of [0.868, 1.606]) disc(x, y, 0.235, 0.016, 0.019, brass, 6)
      for (const y of [0.278, 0.59]) disc(side * 0.238, y, 0.2, 0.014, 0.018, brass, 6)
      for (let j = 0; j < 2; j++) {
        const u = x * (0.695 + j * 0.083)
        cable(
          [
            [u, 0.823, 0.235],
            [u, 0.678, 0.24],
            [u, 0.565, 0.23],
            [u * 0.68, 0.524, 0.157],
          ],
          0.012,
          j ? steel : brass,
        )
        post(u, 0.782, 0.235, 0.02, 0.058, bronze)
      }
    }
    for (const x of [-pitch, 0, pitch]) {
      const top = x === 0 ? 2.261 : 2.116
      ring(x, centre, 0.263, 0.182, 0.014, brass)
      ring(x, centre, 0.28, 0.166, 0.005, bronze)
      for (const dx of [-0.131, 0.131]) {
        disc(x + dx, centre - 0.126, 0.275, 0.01, 0.012, bronze, 6)
        disc(x + dx, centre + 0.126, 0.275, 0.01, 0.012, bronze, 6)
      }
      put(new T.CylinderGeometry(0.019, 0.001, 0.032, 3), x, centre + 0.19, 0.283, brass, 0, Math.PI)
      post(x, 1.902, -0.022, 0.081, 0.05, bronze, 0.061)
      post(x, 1.955, -0.022, 0.051, 0.059, brass, 0.044)
      post(x, (top + 1.98) / 2, -0.022, 0.018, top - 1.98, steel, 0.011)
      post(x, top - 0.04, -0.022, 0.027, 0.016, brass)
      post(x, top - 0.023, -0.022, 0.019, 0.015, bronze)
      post(x, 1.752, -0.022, 0.096, 0.018, brass)
      // Copper feeders loop into the antenna sockets behind the cabinet.
      cable(
        [
          [x, 1.82, -0.08],
          [x + 0.041, 1.79, -0.22],
          [x + 0.1, 1.741, -0.301],
          [x + 0.11, 1.45, -0.291],
          [x, 1.124, -0.25],
        ],
        0.013,
        bronze,
      )
    }
  })
  const pointer = buildParts(({ disc, put, slab }) => {
    disc(0, 0, 0, 0.073, 0.03, wire, 32)
    disc(0, 0, 0.016, 0.058, 0.015, brass, 24)
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6
      put(
        new T.BoxGeometry(0.013, 0.009, 0.028),
        0.071 * Math.sin(a),
        0.071 * Math.cos(a),
        0.006,
        steel,
        0,
        0,
        -a,
      )
    }
    slab(0, 0.024, 0.023, 0.043, 0.145, 0.03, 0.011, ivory)
    for (const sign of [-1, 1])
      put(new T.BoxGeometry(0.026, 0.069, 0.025), sign * 0.02, 0.086, 0.029, ivory, 0, 0, sign * 0.79)
    disc(0, 0, 0.043, 0.015, 0.01, bronze, 6)
  })
  const bulbs = [2.116, 2.261].map((top) =>
    buildParts(({ put, post, disc }) => {
      disc(0.092, 1.012, 0.24, 0.009, 0.01, 0xffffff, 12)
      disc(-0.092, 1.012, 0.24, 0.009, 0.01, 0xffffff, 12)
      post(0, 1.954, -0.022, 0.051, 0.032, 0xffffff)
      put(new T.SphereGeometry(0.038, 16, 10), 0, top, -0.022, 0xffffff)
    }),
  )
  const base = new T.Group()
  for (const [g, gloss] of [
    [casework, false],
    [metal, true],
  ]) {
    const m = new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: gloss ? 0.44 : 0.16,
      roughness: gloss ? 0.34 : 0.46,
    })
    const body = new T.Mesh(g, m)
    body.castShadow = body.receiveShadow = true
    base.add(body)
  }
  cast = { base, pointer, bulbs }
  return cast
}

function enamelPlate(index) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 576
  const ctx = c.getContext('2d')
  const color = ctx.createLinearGradient(0, 0, 0, c.height)
  color.addColorStop(0, '#143840')
  color.addColorStop(0.27, '#245761')
  color.addColorStop(1, '#0b2c34')
  ctx.fillStyle = color
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#efd199'
  ctx.font = 'bold 46px monospace'
  ctx.fillText('R E L A Y    0' + (index + 1), 512, 55)
  ctx.fillRect(44, 51, 236, 4)
  ctx.fillRect(744, 51, 236, 4)
  for (let i = 0; i < 3; i++) {
    const x = 512 + (i - 1) * 340
    ctx.fillStyle = '#091c25'
    ctx.beginPath()
    ctx.arc(x, 286, 164, 0, 2 * Math.PI)
    ctx.fill()
    ctx.fillStyle = '#fff0cb'
    ctx.font = 'bold 71px sans-serif'
    ctx.fillText(letters[i], x, 502)
    ctx.fillStyle = '#a07847'
    ctx.fillRect(x - 129, 497, 74, 4)
    ctx.fillRect(x + 55, 497, 74, 4)
  }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  const plate = new T.Mesh(new T.PlaneGeometry(1.24, 0.6975), new T.MeshBasicMaterial({ map: tex }))
  plate.position.set(0, 1.27, 0.235)
  return plate
}

export function makeRelay(index) {
  const { base, pointer, bulbs } = hardware()
  const root = base.clone()
  root.name = 'Street relay ' + (index + 1)
  root.add(enamelPlate(index))
  const needles = [],
    lamps = []
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * pitch
    const hand = new T.Mesh(
      pointer,
      new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.2, roughness: 0.44 }),
    )
    hand.name = 'Dial ' + letters[i]
    hand.position.set(x, centre, 0.307)
    const lamp = new T.Mesh(bulbs[i === 1 ? 1 : 0], new T.MeshBasicMaterial())
    lamp.position.x = x
    needles.push(hand)
    lamps.push(lamp)
    root.add(hand, lamp)
  }
  let last = -1
  function update(time, state, live = false, nearby = false) {
    const dt = last < 0 ? 0 : Math.max(0, time - last)
    const snap = last < 0 || dt === 0 || dt > 0.4 || !nearby
    last = time
    for (let i = 0; i < 3; i++) {
      const hand = needles[i],
        aligned = state[i] === 0
      const target = -quarter * state[i]
      const delta = target - hand.rotation.z
      const arc = Math.atan2(Math.sin(delta), Math.cos(delta))
      if (snap || Math.abs(arc) < 0.001) hand.rotation.z = target
      else hand.rotation.z += arc * (1 - Math.exp(-dt * 22))
      const lamp = lamps[i].material
      lamp.color.setHex(aligned || live ? 0x69ffcf : 0xff8728)
      if (!live && !aligned) lamp.color.multiplyScalar(nearby ? 0.84 + 0.14 * Math.cos(4 * time - i) : 0.45)
      hand.material.emissive.setHex(aligned ? 0x164632 : 0x261b13)
    }
  }
  update(0, startRelay(index))
  // Project the physical control centres so a tap stays aligned after rotation,
  // resizing, or a switch to the lighter internal drawing resolution.
  function dialAt(camera, x, y, viewport) {
    if (!root.visible || !viewport.width || !viewport.height) return -1
    const screen = (point) => {
      const projected = point.project(camera)
      return [
        viewport.left + (1 + projected.x) * viewport.width * 0.5,
        viewport.top + (1 - projected.y) * viewport.height * 0.5,
      ]
    }
    const centres = needles.map((needle) => screen(needle.getWorldPosition(new T.Vector3())))
    const radius = Math.max(
      18,
      0.48 * Math.hypot(centres[1][0] - centres[0][0], centres[1][1] - centres[0][1]),
    )
    const distances = centres.map(([u, v]) => Math.hypot(x - u, y - v))
    const best = Math.min(...distances)
    return best <= radius ? distances.indexOf(best) : -1
  }
  return { root, update, dialAt }
}
