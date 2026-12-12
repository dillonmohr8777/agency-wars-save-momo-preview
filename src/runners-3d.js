// Delivery crews reuse the shopkeepers' eighteen-joint skeleton, with their
// own faces, helmets, bags and district colors. No extra model downloads.
import * as T from '../vendor/three.js'
import { makeWalker } from './neighbors.js'
import { dist, nearby } from './city.js'

const ink = 0x101f33,
  navy = 0x203b53,
  cream = 0xfff2d7,
  gold = 0xffbd33
const mint = 0x61f7d6,
  vermilion = 0xe5412b,
  copper = 0xd87336
const pi = Math.PI

function harness({ panel, cord }, chest, depth, tape) {
  for (const s of [-1, 1]) {
    cord(chest, ink, 2.1, [
      [s * 10.5, 103, -depth],
      [s * 11.8, 134, -depth],
      [s * 10.5, 143, -6],
      [s * 10.68, 144.5, 2.6],
      [s * 11.33, 137, depth * 0.85],
      [s * 10, 126, depth * 0.96],
      [s * 14.72, 111, depth * 0.74],
      [s * 18.8, 107, 0],
      [s * 13.91, 104, -depth],
    ])
    panel(chest, tape, s * 10.3, 130, depth * 0.96 + 1.96, 3.71, 4.6, 1.21, s * 0.12, 0, s * 0.32)
  }
  panel(chest, ink, 0, 125, depth + 1.94, 21, 2.11, 1.24)
  panel(chest, tape, 2, 125, depth + 2.71, 4.11, 3.2, 1.16)
}

// Rook carries a canvas satchel with a checkerboard dispatch patch and rolled
// bolts of cloth. His work cap is cut low at the back, high over the brow.
const rook = {
  colors: ['Rook', 0xb9714c, 0x432c21, 0x9f3928, 0x2d4152, 0x8e4925, 22.7],
  head({ oval, cut, cord, panel }, b) {
    const hair = 0x432c21
    cut(b, hair, 0, 1.86, [
      [147.62, 4.52, 4.4, 3.32],
      [149.56, 7.4, 7.84, 2.41],
      [153, 9.12, 9.13, 1.61],
      [156, 9.64, 8.61, 0.62],
    ])
    for (const s of [-1, 1]) {
      oval(b, hair, s * 2.32, 156.42, 10.72, 3.42, 1.19, 1.19, -s * 0.28)
      oval(b, hair, s * 9.42, 156.52, 2.88, 1.33, 7.15, 3.35, -s * 0.16)
    }
    cut(
      b,
      ink,
      0,
      -0.33,
      [
        [166.86, 10.96, 11.36],
        [168.42, 11.17, 11.71],
        [169.21, 11.31, 11.37],
      ],
      16,
    )
    cut(
      b,
      0xcf4725,
      0,
      -0.23,
      [
        [168.73, 11.65, 11.93],
        [173.99, 10.76, 10.83],
        [177.27, 7.1, 7],
        [178.52, 2.77, 3],
      ],
      16,
    )
    oval(b, gold, 0, 178.71, 0, 1.28, 0.71, 1.13)
    oval(b, 0xc14628, 0, 168.48, 10.21, 11.76, 0.82, 6.52, 0, 16)
    panel(b, cream, 0, 172.46, 11.21, 5.37, 4.9, 0.98, 0, -0.17)
    for (const s of [-1, 1])
      panel(b, ink, s * 1.18, 172.46 + s * 1.12, 11.79 - s * 0.2, 2.24, 2.21, 0.51, 0, -0.17)
  },
  jacket(kit, body, chest) {
    const { cut, panel, sew } = kit
    cut(chest, 0xf1a126, 0, -0.8, [
      [139, 10.64, 12.08],
      [143.19, 10.21, 11.53],
      [148.62, 7.43, 7.97],
    ])
    cut(
      body,
      ink,
      0,
      0,
      [
        [87.04, 23.5, 16.81],
        [93, 24, 16.95],
      ],
      16,
    )
    for (const s of [-1, 1]) panel(body, 0x822e23, 10.5 * s, 103.6, 14.31, 14, 11.6, 3, 0, 0, s * 0.39)
    panel(body, cream, 0, 115, 16.16, 1.46, 42, 1.61)
    harness(kit, chest, 16, gold)
    panel(chest, ink, 0, 121.29, -20.2, 36.8, 40, 13.95)
    panel(chest, 0xb44b23, 0, 122, -27.39, 34.9, 33, 2.4)
    panel(chest, gold, 0, 130, -29.12, 34.89, 14.99, 1.62)
    for (let i = -2; i <= 2; i++)
      for (const j of [-1, 1])
        panel(
          chest,
          (i + (j > 0 ? 1 : 0)) % 2 === 0 ? cream : ink,
          i * 5.65,
          116 + j * 2.8,
          -28.91,
          5.66,
          5.59,
          0.95,
        )
    for (const s of [-1, 1]) {
      sew(
        chest,
        s === 1 ? cream : gold,
        new T.CylinderGeometry(3.63, 3.63, 37.84, 14),
        0,
        143,
        -22.31 + s * 3.54,
        0,
        0,
        pi / 2,
      )
      panel(chest, ink, s * 11.28, 143, -22.27, 2.7, 7.98, 14.56)
    }
  },
}

// Echo’s transmitter has a matching waveform on the jacket, a coiled copper
// lead, and a telescoping antenna visible above their left shoulder.
const echo = {
  colors: ['Echo', 0x7f4436, 0x1a202d, 0x097e88, 0x183b4e, 0x208a89, 19.42],
  trim: mint,
  head({ cut, oval, cord, panel, ring }, b) {
    const hair = 0x212235
    oval(b, hair, 0.02, 168.62, -1.32, 11.4, 10.74, 12.27, 0, 18)
    for (let j = -3; j <= 3; j++) {
      oval(b, hair, j * 2.74, 170 + Math.sin(j * 0.86) * 1.09, 9.31 - j * j * 0.59, 2.71, 3.01, 2.9, 0.4)
    }
    for (let j = 0; j < 4; j++) oval(b, hair, -6.27 + Math.sin(j), 164.53 - 3.23 * j, -8.42, 4.72, 4.72, 4.72)
    for (const s of [-1, 1]) {
      oval(b, ink, 11.1 * s, 160, -0.02, 2.84, 5.43, 5.21)
      oval(b, mint, 12.21 * s, 160, -0.1, 2.1, 4.12, 4.14)
      oval(b, 0x09666d, 13.21 * s, 160, -0.1, 1.77, 2.74, 2.89)
    }
    cord(b, mint, 0.83, [
      [-11.76, 162.12, -2.54],
      [-11.4, 171.5, -2.44],
      [-4, 178.83, -2.41],
      [5, 178.67, -2.41],
      [11.27, 171.14, -2.44],
      [11.78, 162.1, -2.55],
    ])
    cord(b, ink, 0.33, [
      [11.72, 159, 2.74],
      [9.64, 155.2, 7.13],
      [4.8, 155.74, 11.47],
    ])
    oval(b, ink, 4.99, 155.7, 11.41, 1.33, 0.72, 0.9)
    ring(b, gold, -10.44, 155.11, 0.5, 1.42, 0.21)
  },
  jacket(kit, body, chest) {
    const { cut, panel, cord, ring, oval } = kit
    cut(chest, 0x224559, 0, -1, [
      [138, 13.62, 12.71],
      [144, 12.53, 11.67],
      [147.91, 10.14, 8.8],
    ])
    cut(
      body,
      navy,
      0,
      0,
      [
        [89, 20.89, 13.31],
        [94, 21.04, 13.27],
        [98, 20.76, 12.89],
      ],
      16,
    )
    harness(kit, chest, 12.2, mint)
    panel(chest, ink, 0, 121, -15.9, 32.86, 36, 13.61)
    panel(chest, 0x2c6a73, 0, 122, -23.46, 29.63, 31.24, 2.41)
    panel(chest, ink, 0, 132, -24.76, 25, 7.79, 1.21)
    for (let j = -3; j <= 3; j++) {
      const h = 3.44 + 2.42 * Math.cos(j * 2.25)
      panel(chest, mint, j * 2.81, 132, -25.51, 1.36, h, 0.93)
      panel(chest, mint, j * 1.77, 116, 13.64, 0.95, h, 0.48)
    }
    ring(chest, copper, -4.5, 116, -25.13, 6.3, 1.1)
    ring(chest, copper, -4.5, 116, -25.13, 3.84, 0.84)
    panel(chest, navy, 12.56, 148.12, -18.25, 2.06, 28.42, 2.06)
    panel(chest, cream, 12.56, 164.62, -18.25, 1.07, 10.58, 1.07)
    oval(chest, mint, 12.56, 170.35, -18.25, 1.24, 1.22, 1.27)
    cord(chest, copper, 0.49, [
      [-3, 111, -25],
      [5, 105, -24],
      [13.15, 116, -24],
      [12.6, 131, -18],
    ])
  },
}

// Prism has a swept track helmet and a diamond-shaped glass carrier secured
// to the frame by two crossed straps.
const prism = {
  colors: ['Prism', 0xd6926a, 0x43243a, 0x253358, 0x213153, 0xd32d3e, 19.4],
  head({ cut, panel, oval, cord }, b) {
    cut(
      b,
      ink,
      0,
      -1.2,
      [
        [166.77, 10.75, 11.98],
        [169, 11.13, 12.63],
        [170, 11.12, 12.43],
      ],
      16,
    )
    cut(
      b,
      0xe14045,
      0,
      -1.2,
      [
        [169.68, 11.58, 12.96],
        [173.32, 11.34, 12.59],
        [177.72, 8.45, 10.72, -0.48],
        [180.54, 3.5, 6, -2.54],
      ],
      16,
    )
    for (const s of [-1, 1]) {
      oval(b, ink, 10.31 * s, 164.19, 0.5, 1.7, 4.8, 3.75)
      oval(b, ink, 4.41 * s, 162.84, 10.58, 4.31, 2.8, 1.01, 0.13 * s, 14)
      panel(b, 0xd3684e, 5.34 * s, 163.5, 11.51, 4.13, 0.58, 0.42, s * 0.12)
      cord(b, cream, 0.68, [
        [s * 2, 170.13, 11.51],
        [s * 2.86, 173.42, 11.06],
        [s * 3.45, 176, 9.47],
        [s * 4.07, 178.57, 6.38],
        [s * 4.55, 180.44, 1.1],
        [s * 5.34, 179.3, -8.1],
        [s * 6.72, 176.64, -11.1],
      ])
      cord(b, ink, 0.42, [
        [s * 8.18, 163, 10.32],
        [s * 10.54, 164.5, 4.6],
        [s * 10.68, 164.7, 0.13],
      ])
    }
    panel(b, ink, 0, 163.31, 11.24, 2.77, 0.7, 0.66)
    panel(b, gold, 0, 172.82, 11.47, 2.5, 2.5, 0.72, pi / 4)
  },
  jacket(kit, body, chest) {
    const { cut, panel, cord } = kit
    cut(chest, vermilion, 0, -0.3, [
      [140, 10.63, 11.74],
      [144.47, 8.43, 9.12],
      [147.13, 7.84, 7.92],
    ])
    cut(
      body,
      vermilion,
      0,
      0,
      [
        [91, 20.48, 13.91],
        [96.46, 20.86, 13.94],
      ],
      16,
    )
    for (const s of [-1, 1]) {
      cord(chest, cream, 2.56, [
        [s * 10.3, 142, -8.66],
        [s * 12.49, 143.11, 3.76],
        [s * 11.27, 136.61, 11.09],
        [0, 119.76, 13.72],
      ])
      cord(chest, vermilion, 1.35, [
        [s * 13.03, 123.96, 9.92],
        [s * 6.16, 115.77, 12.21],
        [0, 109, 12.24],
      ])
    }
    panel(chest, gold, 0, 129.34, 14.03, 4.71, 4.71, 1.3, pi / 4)
    panel(chest, ink, 0, 121.45, -16.04, 34.11, 37, 14.48)
    panel(chest, 0xb32b42, 0, 123, -23.39, 32.43, 29.7, 1.66)
    panel(chest, gold, 0, 122.76, -24.78, 17.13, 17.13, 1.21, pi / 4)
    panel(chest, 0xa4ecfa, 0, 122.76, -25.58, 13.69, 13.69, 1.02, pi / 4)
    for (const s of [-1, 1]) panel(chest, ink, 0, 122.78, -26.41, 2.42, 41.41, 0.91, s * 0.76)
  },
}

// A single draw per street prop, including the parcel inside the open locker.
function fixture(paint) {
  const parts = []
  const add = (g, c, x, y, z, rx = 0, rz = 0) => {
    g.rotateX(rx).rotateZ(rz).translate(x, y, z)
    g.deleteAttribute('uv')
    const rgb = new Float32Array(g.attributes.position.count * 3),
      color = new T.Color(c)
    for (let i = 0; i < rgb.length; i += 3) color.toArray(rgb, i)
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    parts.push(g)
  }
  const box = (c, x, y, z, w, h, d, rz = 0) => add(new T.BoxGeometry(w, h, d), c, x, y, z, 0, rz)
  const roll = (c, x, y, z, r, h) => add(new T.CylinderGeometry(r, r, h, 14), c, x, y, z, 0, pi / 2)
  paint(box, roll)
  const mesh = new T.Mesh(
    T.mergeGeometries(parts),
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.53 }),
  )
  parts.forEach((g) => g.dispose())
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

function locker(color, empty) {
  return fixture((box, roll) => {
    box(ink, 0, 0.06, 0, 1.15, 0.12, 0.74)
    box(navy, 0, 0.36, 0, 1, 0.56, 0.58)
    box(ink, 0, 1, 0, 0.94, 0.78, 0.41)
    for (const s of [-1, 1]) {
      box(color, s * 0.49, 1, 0, 0.11, 0.83, 0.71)
      box(cream, s * 0.49, 1.05, 0, 0.115, 0.104, 0.72)
      box(color, 0, 0.41, 0.306 * s, 0.79, 0.31, 0.084)
      for (let j = -1; j <= 1; j++) box(ink, 0.17 * j, 0.41, 0.356 * s, 0.071, 0.23, 0.058, -0.56)
    }
    box(color, 0, 1.43, 0, 1.15, 0.16, 0.78)
    if (!empty) {
      roll(color === gold ? cream : copper, 0, 1, 0.273, 0.139, 0.6)
      for (const s of [-1, 1]) roll(color, s * 0.284, 1, 0.273, 0.173, 0.049)
    }
  })
}

function finishFlags() {
  return fixture((box) => {
    for (const s of [-1, 1]) {
      box(ink, s * 1.08, 0.08, 0, 0.39, 0.16, 0.42)
      box(cream, s * 1.08, 1.34, 0, 0.071, 2.63, 0.071)
      box(vermilion, s * 1.08, 1.26, 0, 0.084, 0.46, 0.084)
      for (let j = 0; j < 3; j++)
        for (let k = 0; k < 6; k++)
          box((j + k) % 2 ? ink : cream, s * (1.01 - j * 0.14), 2.55 - k * 0.14, 0, 0.143, 0.142, 0.048)
    }
    box(gold, 0, 0.014, 0, 2.32, 0.02, 0.22)
  })
}

function parcel(i) {
  const paint = [gold, mint, vermilion][i]
  return fixture((box, roll) => {
    box(ink, 0, 0, 0, 0.343, 0.34, 0.155)
    box(paint, 0, 0.007, 0.079, 0.311, 0.289, 0.022)
    box(navy, 0, 0.083, 0.099, 0.302, 0.096, 0.024)
    for (const s of [-1, 1]) {
      box(ink, s * 0.117, 0.112, -0.078, 0.039, 0.206, 0.178, -0.127 * s)
      box(cream, s * 0.12, 0.047, 0.124, 0.035, 0.047, 0.04)
    }
    if (i === 0) {
      roll(cream, 0, 0.184, 0, 0.052, 0.399)
      for (const s of [-1, 1]) roll(ink, s * 0.12, 0.184, 0, 0.054, 0.03)
    } else if (i === 1) {
      for (let j = -3; j <= 3; j++) roll(j % 2 ? copper : 0xc45526, j * 0.029, -0.044, 0.133, 0.071, 0.029)
      for (const s of [-1, 1]) roll(ink, s * 0.107, -0.044, 0.133, 0.083, 0.017)
    } else {
      box(gold, 0, 0, 0.131, 0.186, 0.186, 0.014, pi / 4)
      box(0x92dcef, 0, 0, 0.148, 0.144, 0.144, 0.019, pi / 4)
      for (const s of [-1, 1]) box(ink, 0, 0, 0.17, 0.026, 0.381, 0.012, (pi / 4) * s)
    }
  })
}

// The parcel rides the animated rig, including jumps, turns and each of the
// founders' different shoulder heights. Leave model ownership with World.
function fitParcel() {
  let anchor, neck, spine
  const up = new T.Vector3(),
    right = new T.Vector3(),
    back = new T.Vector3()
  const basis = new T.Matrix4()
  return (bag, actor, yaw) => {
    if (anchor !== actor.body) {
      anchor = actor.body
      neck = anchor.getObjectByName(actor.id === 3 ? 'Gimbal' : 'neck')
      // In the founder rigs Spine02 sits above the belt, Spine near the neck.
      spine = anchor.getObjectByName('Spine02')
    }
    if (actor.id === 3) {
      neck.localToWorld(bag.position.set(0, 0.291, -0.247))
      neck.getWorldQuaternion(bag.quaternion)
      bag.rotateY(pi)
      bag.scale.setScalar(0.53)
    } else {
      spine.getWorldPosition(bag.position)
      neck.getWorldPosition(up)
      bag.position.lerp(up, 0.19)
      up.sub(bag.position).normalize()
      right.set(Math.cos(yaw), 0, Math.sin(yaw))
      back.crossVectors(right, up).normalize()
      right.crossVectors(up, back)
      bag.position.addScaledVector(back, 0.186)
      bag.quaternion.setFromRotationMatrix(basis.makeBasis(right, up, back))
      bag.scale.setScalar(1)
    }
  }
}

function height(q) {
  return Math.abs(q.x - nearby(q.x)) > 7.5 && Math.abs(q.z - nearby(q.z)) > 7.5 ? 0.143 : 0.013
}

export class Runners {
  constructor(parent) {
    this.root = new T.Group()
    this.root.name = 'Last-mile couriers'
    this.crew = [makeWalker(4, rook), makeWalker(2, echo), makeWalker(3, prism)]
    this.props = [locker(gold, false), locker(mint, false), locker(mint, true), finishFlags()]
    this.bags = [0, 1, 2].map(parcel)
    this.fit = fitParcel()
    this.root.add(...this.crew.map((a) => a.root), ...this.props, ...this.bags)
    this.root.visible = false
    parent.add(this.root)
  }
  frame(world, s, dt, time, focus) {
    this.root.visible = !!s.runners && !s.underground && s.frequency
    if (!this.root.visible) return
    const f = s.save.frequency
    for (const q of s.runners) {
      const a = this.crew[q.d],
        talking = focus === q
      const distance = dist(s.p, q)
      a.root.visible = talking || (distance < 85 && (!focus || dist(focus, q) > 4))
      if (!a.root.visible) continue
      const y = height(q)
      a.root.position.set(q.x, y, q.z)
      a.root.rotation.y = talking ? -0.71 : q.yaw
      a.animate(dt, {
        moving: q.speed > 0 && !talking,
        speed: talking ? 0 : q.speed,
        talking,
        panic: q.panic,
        powered: f.power[q.zone],
        time,
        turn: talking ? 0 : q.turn,
      })
      if (!focus && distance > 4.4 && distance < 29 && !q.panic)
        world.label(q, 2.19, q.name + (f.runners?.[q.d] ? '' : ' · Courier'), q.color)
    }
    const e = s.errand
    const carrier =
      e?.carried &&
      !focus &&
      world.people?.find(
        (a) => a.used && a.id === s.hero && a.root.visible && dist(a.root.position, s.p) < 0.01,
      )
    for (let i = 0; i < this.bags.length; i++) {
      const bag = this.bags[i]
      bag.visible = !!carrier && e.d === i
      if (bag.visible) this.fit(bag, carrier, s.p.yaw)
    }
    const id = !e ? -1 : e.d === 2 ? 3 : !e.carried ? e.d : e.d === 1 ? 2 : -1
    for (let i = 0; i < this.props.length; i++) {
      const m = this.props[i]
      m.visible = i === id
      if (!m.visible) continue
      const q = e.carried ? e.target : e.pickup
      m.position.set(q.x, height(q), q.z)
      const dir = e.d === 1 && e.carried ? e.sign : -e.sign
      m.rotation.y = e.axis === 'x' ? (dir * pi) / 2 : dir > 0 ? 0 : pi
      if (!focus && dist(s.p, q) < 35) world.label(q, i === 3 ? 2.83 : 1.85, q.name, '#ffdb83')
    }
  }
  dispose() {
    this.root.removeFromParent()
    this.crew.forEach((a) => a.dispose())
    for (const m of [...this.props, ...this.bags]) {
      m.geometry.dispose()
      m.material.dispose()
    }
  }
}
