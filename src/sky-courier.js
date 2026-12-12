// Air post. Small batches share their buffers across all districts. Geometry
// is built on the first flight, keeping the ordinary street scene lightweight.
import * as T from '../vendor/three.js'
import { angle, bearing, dist } from './city.js'

const { sin, cos, PI } = Math
const full = PI * 2
const navy = 0x143048,
  steel = 0x28475b,
  cream = 0xfff5d8,
  mint = 0x77f6e0,
  vermilion = 0xf44521,
  gold = 0xffb540,
  yellow = 0xffdf73,
  brass = 0xb26729,
  blue = 0x167db8
function group(parent, name) {
  const node = new T.Group()
  node.name = name
  parent.add(node)
  return node
}

// Extruded folded paper, feather and arrow profiles. The thin side faces
// are visible when the mail pitches into the air current.
function panel(points, depth) {
  const vertices = []
  const z = depth / 2
  for (let i = 0; i < points.length; i++) {
    const a = points[i],
      b = points[(i + 1) % points.length]
    if (i > 0 && i < points.length - 1) {
      vertices.push(...points[0], z, ...a, z, ...b, z, ...points[0], -z, ...b, -z, ...a, -z)
    }
    vertices.push(...a, z, ...a, -z, ...b, -z, ...a, z, ...b, -z, ...b, z)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.computeVertexNormals()
  return geometry
}
function buildParts(paint) {
  const parts = []
  function add(geometry, x, y, z, tint, roll = 0) {
    if (roll) geometry.rotateZ(roll)
    geometry.translate(x, y, z)
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    if (g !== geometry) geometry.dispose()
    g.deleteAttribute('uv')
    const c = new T.Color(tint)
    const rgb = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < rgb.length; i += 3) c.toArray(rgb, i)
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    parts.push(g)
  }
  const bar = (x, y, z, w, h, d, c, roll) => add(new T.BoxGeometry(w, h, d), x, y, z, c, roll)
  const arc = (r, t, c, off = 0, length = full, depth = 0) =>
    add(new T.TorusGeometry(r, t, 7, Math.max(4, Math.ceil(length * 11)), length), 0, 0, depth, c, off)
  const badge = (x, y, z, r, d, c) => add(new T.CylinderGeometry(r, r, d, 28).rotateX(PI / 2), x, y, z, c)
  paint({ add, bar, arc, badge })
  const combined = T.mergeGeometries(parts)
  for (const part of parts) part.dispose()
  return combined
}
function makeShapes() {
  const rim = buildParts(({ arc, bar, add, badge }) => {
    arc(2.34, 0.163, navy)
    arc(2.52, 0.047, brass)
    arc(2.18, 0.058, cream, 0, full, -0.05)
    for (const side of [-1, 1]) {
      for (let n = 0; n < 3; n++) {
        const w = 1.38 - 0.26 * n
        const outline = [
          [0, -0.13],
          [w - 0.29, -0.035],
          [w, 0.28],
          [0, 0.18],
        ].map(([x, y]) => [x * side, y])
        add(
          panel(side > 0 ? outline : outline.reverse(), 0.112),
          side * 2.4,
          0.21 - n * 0.32,
          -0.024,
          n === 1 ? gold : cream,
        )
      }
      badge(side * 2.41, 0, 0.063, 0.34, 0.26, steel)
      badge(side * 2.41, 0, 0.22, 0.246, 0.099, brass)
      badge(side * 2.41, 0, 0.284, 0.17, 0.047, cream)
    }
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6
      bar(cos(a) * 2.34, sin(a) * 2.34, 0.115, 0.35, 0.18, 0.13, brass, a)
      bar(cos(a) * 2.34, sin(a) * 2.34, 0.19, 0.21, 0.088, 0.06, cream, a)
    }
  })
  const lights = buildParts(({ arc, badge }) => {
    arc(2.32, 0.089, gold, 0, full, 0.115)
    arc(2.5, 0.036, yellow, 0, full, 0.06)
    for (const sign of [-1, 1]) badge(2.41 * sign, 0, 0.32, 0.117, 0.05, vermilion)
    for (let n = 0; n < 12; n++)
      arc(2.39, 0.046, n % 2 === 0 ? vermilion : cream, (n * PI) / 6 + 0.115, 0.223, 0.184)
  })
  const vanes = buildParts(({ arc, bar }) => {
    for (let i = 0; i < 3; i++) {
      const a = (i * full) / 3
      arc(2.069, 0.039, yellow, a, 1.39, 0.039)
      arc(2.069, 0.063, cream, a + 1.42, 0.156, 0.039)
      for (let j = 0; j < 4; j++) {
        const r = 2.68,
          theta = a + j * 0.153
        bar(r * cos(theta), r * sin(theta), 0, 0.13 + j * 0.044, 0.05, 0.095, j === 3 ? cream : gold, theta)
      }
    }
  })
  const lead = buildParts(({ arc, bar }) => {
    arc(2.27, 0.074, mint)
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2
      arc(2.44, 0.045, cream, a - 0.22, 0.44)
      bar(2.32 * cos(a), 2.32 * sin(a), 0.066, 0.36, 0.12, 0.124, mint, a)
    }
  })
  const letter = buildParts(({ bar, add, badge }) => {
    bar(0, 0, 0, 1.76, 1.19, 0.118, navy)
    bar(0, 0, 0.071, 1.68, 1.126, 0.074, cream)
    // Two separately folded edges, scored seams, red wax and a brass seal.
    add(
      panel(
        [
          [-0.81, -0.535],
          [0.81, -0.535],
          [0, 0.085],
        ],
        0.042,
      ),
      0,
      0,
      0.127,
      0xf2c890,
    )
    add(
      panel(
        [
          [-0.813, 0.507],
          [0, -0.17],
          [0.813, 0.507],
        ],
        0.031,
      ),
      0,
      0,
      0.16,
      0x9a643b,
    )
    add(
      panel(
        [
          [-0.815, 0.55],
          [0, -0.111],
          [0.815, 0.55],
        ],
        0.034,
      ),
      0,
      0,
      0.187,
      0xfff9e6,
    )
    for (const sign of [-1, 1])
      for (let j = 0; j < 8; j++)
        bar((j - 3.5) * 0.198, 0.493 * sign, 0.214, 0.107, 0.067, 0.014, j % 2 ? blue : vermilion, 0.27)
    badge(0, -0.079, 0.223, 0.198, 0.102, 0xb32416)
    badge(0, -0.079, 0.288, 0.155, 0.052, vermilion)
    bar(0, -0.079, 0.328, 0.118, 0.118, 0.03, yellow, PI / 4)
  })
  const arrow = buildParts(({ add }) => {
    const bolt = [
      [0.51, 0],
      [-0.018, 0.462],
      [-0.018, 0.206],
      [-0.54, 0.206],
      [-0.54, -0.206],
      [-0.018, -0.206],
      [-0.018, -0.462],
    ]
    for (const [scale, z, color] of [
      [1.28, 0, navy],
      [1, 0.086, cream],
    ]) {
      const outline = bolt.map(([x, y]) => [x * scale, y * scale])
      // These two convex pieces meet at the neck of the arrow.
      add(panel([outline[0], outline[1], outline[6]], 0.104), 0, 0, z, color)
      add(panel(outline.slice(2, 6), 0.104), 0, 0, z, color)
    }
  })
  const box = buildParts(({ bar, add, badge }) => {
    bar(0, 0, 0, 1.31, 1.47, 0.55, navy)
    bar(0, 0, 0.068, 1.2, 1.39, 0.55, vermilion)
    bar(0, 0.68, 0, 1.44, 0.14, 0.74, gold)
    bar(0, -0.71, 0, 1.43, 0.16, 0.74, steel)
    bar(0, 0.32, 0.371, 1.08, 0.24, 0.069, navy)
    bar(0, 0.474, 0.426, 1.16, 0.062, 0.21, cream)
    badge(0, -0.217, 0.359, 0.345, 0.081, navy)
    bar(0, -0.22, 0.432, 0.494, 0.31, 0.033, cream)
    add(
      panel(
        [
          [-0.23, 0.118],
          [0, -0.061],
          [0.23, 0.118],
        ],
        0.03,
      ),
      0,
      -0.207,
      0.459,
      blue,
    )
  })
  return { rim, lights, vanes, lead, letter, arrow, box }
}
function mesh(parent, geometry, material) {
  const object = new T.Mesh(geometry, material)
  parent.add(object)
  return object
}
function gate(parent, shapes, enamel, lit, index) {
  const root = group(parent, 'Air post hoop ' + index)
  const active = index === 0
  if (active) mesh(root, shapes.rim, enamel).castShadow = true
  mesh(root, active ? shapes.lights : shapes.lead, lit)
  const blades = active ? mesh(root, shapes.vanes, lit) : null
  const arrow = mesh(root, shapes.arrow, lit)
  const letter = mesh(root, shapes.letter, lit)
  const box = mesh(root, shapes.box, lit)
  if (!active) letter.scale.setScalar(0.81)
  return { root, blades, arrow, letter, box }
}

// Offset tracks of folded streamers make the air's direction visible without
// obscuring the actual opening. One instanced draw also handles the paper burst.
class Current {
  constructor(parent) {
    this.mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 108)
    this.mesh.frustumCulled = false
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.tmp = new T.Object3D()
    this.paint = new T.Color()
    parent.add(this.mesh)
  }
  strip(x, y, z, w, h, length, yaw, pitch, roll, tint) {
    const o = this.tmp
    o.position.set(x, y, z)
    o.scale.set(w, h, length)
    o.rotation.set(pitch, yaw, roll, 'YXZ')
    o.updateMatrix()
    this.mesh.setMatrixAt(this.count, o.matrix)
    this.mesh.setColorAt(this.count++, this.paint.setHex(tint))
  }
  path(a, b, startY, clock, wind, active) {
    const length = dist(a, b)
    if (length < 3.8) return
    const yaw = bearing(a, b)
    const pitch = Math.atan2(b.y - startY, length)
    // Anchor each streamer to the far hoop. Shrinking the distance to the
    // gate shortens the line of dashes without making them jump backward.
    const count = active ? 17 : 12
    const spacing = active ? 2.46 : 3.6
    for (const s of [-1, 1])
      for (let i = 0; i < count; i++) {
        const age = clock * 2.9 + (s > 0 ? 0.5 : 0)
        const distance = (i + 1 - age + Math.floor(age)) * spacing
        const phase = 1 - distance / length
        if (phase < 0.08 || distance < 0.41) continue
        const curve = sin(phase * PI)
        const swirl = phase * full + clock * 1.76
        const lateral = s * (1.58 + curve * 0.52) + 0.29 * wind * curve
        const y = startY + (b.y - startY) * phase + 0.34 * cos(swirl) * s - 0.44
        const x = a.x + (b.x - a.x) * phase + cos(yaw) * lateral
        const z = a.z + (b.z - a.z) * phase + sin(yaw) * lateral
        const tint = active ? ((i + Math.floor(age)) % 4 === 0 ? cream : yellow) : mint
        const w = active ? 0.088 : 0.05
        this.strip(x, y, z, w, 0.033, 0.23 + curve * (active ? 0.61 : 0.43), -yaw, pitch, swirl, tint)
      }
  }
  burst(g, age, t) {
    for (let i = 0; i < 26; i++) {
      const a = i * 2.399
      const r = 1.36 + age * (1.85 + (i % 7) * 0.23)
      const across = cos(a) * r,
        forward = cos(a * 0.6) * age * 2
      this.strip(
        g.x + cos(g.yaw) * across + sin(g.yaw) * forward,
        g.y + sin(a) * r - age * age * 2,
        g.z + sin(g.yaw) * across - cos(g.yaw) * forward,
        0.088 * (1 - age),
        0.028,
        0.23 * (1 - age),
        a + t * 4,
        a + age * 6,
        a,
        i % 2 ? mint : gold,
      )
    }
  }
  flush() {
    this.mesh.count = this.count
    this.mesh.instanceMatrix.needsUpdate = true
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
  }
}

export class MailRig {
  constructor(parent) {
    this.root = group(parent, 'Windways')
    this.root.visible = false
  }
  prepare() {
    const shapes = makeShapes()
    const enamel = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.18, roughness: 0.46 })
    const lit = new T.MeshBasicMaterial({ vertexColors: true })
    this.gates = Array.from({ length: 3 }, (_, i) => gate(this.root, shapes, enamel, lit, i))
    this.echo = mesh(
      this.root,
      shapes.lights,
      new T.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
      }),
    )
    this.flow = new Current(this.root)
  }
  frame(world, s, dt, time) {
    const m = s.mail
    const last = this.previous
    const delivered = !m && time && last && last.index === last.gates.length && this.elapsed < 0.58
    this.root.visible = !!(m || delivered) && !s.inspect
    if (delivered) {
      this.elapsed += dt
      for (const gate of this.gates) gate.root.visible = false
      this.echo.visible = false
      this.flow.count = 0
      this.flow.burst(last.gates.at(-1), Math.min(1, this.elapsed / 0.58), time)
      this.flow.flush()
      return
    }
    this.previous = m
    this.elapsed = 0
    if (!this.root.visible) return
    if (!this.gates) this.prepare()
    const active = m.gates[m.index]
    const still = time === 0
    for (const [i, model] of this.gates.entries()) {
      const g = m.gates[m.index + i]
      const { root, blades, letter, box, arrow } = model
      root.visible = !!g && dist(s.p, g) < 118
      if (!root.visible) continue
      const back = i === 0 && Math.abs(angle(bearing(s.p, g) - g.yaw)) > PI / 2
      root.position.set(g.x, still ? g.base : g.y, g.z)
      root.rotation.y = -g.yaw + (back ? PI : 0)
      if (blades) blades.rotation.z = time * (-0.92 - Math.min(4, m.chain) * 0.15)
      letter.visible = !!g.letter
      box.visible = g.finish
      const turn = Math.abs(g.turn) > 0.8
      arrow.visible = (!g.letter || turn) && !g.finish
      if (letter.visible) {
        letter.rotation.set(0.096 * cos(time * 2.34), 0.29 * sin(time * 2.03), 0.1 * sin(time * 3.12))
        letter.position.set(0, 0.108 * sin(time * 3.37), 0.19)
      }
      if (box.visible) box.rotation.y = sin(time * 1.55) * 0.257
      if (arrow.visible) {
        arrow.rotation.z = turn ? (g.turn > 0 !== back ? 0 : PI) : PI * 0.5
        arrow.position.set(0, (g.letter ? 1.28 : 0.05) + sin(time * 4) * 0.09, 0.35)
        arrow.scale.setScalar(g.letter ? 0.79 : turn ? 1.42 : 1.05)
      }
    }
    const stream = this.flow
    stream.count = 0
    stream.path(s.p, m.guide || active, s.p.y + 0.74, time, still ? 0 : m.wind, true)
    const next = m.gates[m.index + 1]
    if (next && !m.recover) stream.path(active, next, active.y, time, still ? 0 : m.wind, false)
    this.echo.visible = !still && m.flash > 0 && m.index > 0
    if (this.echo.visible) {
      const prior = m.gates[m.index - 1]
      const age = 1 - m.flash / 0.46
      this.echo.position.set(prior.x, prior.y, prior.z)
      this.echo.rotation.y = -prior.yaw
      this.echo.scale.setScalar(1 + 0.54 * age)
      this.echo.material.opacity = (1 - age) ** 2
      stream.burst(prior, age, time)
    }
    stream.flush()
  }
  dispose() {
    const resources = new Set()
    this.root.traverse((o) => {
      if (o.geometry) resources.add(o.geometry)
      if (o.material) resources.add(o.material)
      if (o.isInstancedMesh) resources.add(o)
    })
    resources.forEach((item) => item.dispose())
    this.root.removeFromParent()
  }
}
