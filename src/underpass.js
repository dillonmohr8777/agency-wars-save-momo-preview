// The broadcast vault uses its own camera, lighting and reflected environment.
// Returning to the city never changes the active street renderer's shadows.
import * as T from '../vendor/three.js'
import { createMomo } from './momo.js'
import { clamp, dist, random } from './city.js'
import { Batch, joint, mesh, tile, image, buildDepot, softLens, half, pi } from './under-depot.js'

const teal = 0x5af7d4,
  steel = 0x163546,
  dark = 0x091625,
  cream = 0xffefcf,
  brass = 0xea9348
const gold = 0xffc145,
  coral = 0xff4f43,
  ice = 0x61deff
function flat(parent, x, z, y, r, c, inner = 0, opacity = 1) {
  const g = inner ? new T.RingGeometry(inner, 1, 64) : new T.CircleGeometry(1, 48)
  const a = mesh(
    parent,
    g,
    new T.MeshBasicMaterial({
      color: c,
      transparent: opacity < 1,
      opacity,
      depthWrite: opacity >= 1,
      side: T.DoubleSide,
    }),
    x,
    y,
    z,
  )
  a.rotation.x = -half
  a.scale.setScalar(r)
  return a
}
function flare(parent, map, x, y, z, w, h, c, strength = 1) {
  const a = new T.Sprite(
    new T.SpriteMaterial({
      map,
      color: c,
      opacity: strength,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  )
  a.position.set(x, y, z)
  a.scale.set(w, h, 1)
  parent.add(a)
  return a
}
function lamp(parent, map, x, y, z, w, h, color, alpha) {
  const a = tile(parent, map, x, y, z, w, h, -half)
  a.material.color.setHex(color)
  a.material.blending = T.AdditiveBlending
  a.material.opacity = alpha
  return a
}
function shadow(parent, map, w, h, x = 0, z = 0) {
  const a = tile(parent, map, x, 0.043, z, w, h, -half)
  a.material.color.setHex(0x00040d)
  return a
}
function rigLighting(scene) {
  const daylight = new T.HemisphereLight(0xb6deff, 0x7f7e70, 0.98)
  const edge = new T.DirectionalLight(0x9cecff, 1.48)
  edge.position.set(-3.1, 5.4, -2.4)
  const fill = new T.DirectionalLight(0xffd49e, 1.05)
  fill.position.set(4, 4, 2.5)
  const goldLight = new T.PointLight(0xff7d32, 25, 8.8, 1.85)
  const top = new T.PointLight(0xffd49e, 47, 13, 1.87)
  const glow = new T.PointLight(0x4bbfff, 11, 7, 1.7)
  scene.add(daylight, edge, fill, goldLight, top, glow)
  const env = image(256, 128, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, '#97bddd')
    g.addColorStop(0.55, '#273e4a')
    g.addColorStop(1, '#304957')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#fff3c1'
    c.fillRect(3, 30, 40, 16)
    c.fillRect(163, 25, 42, 21)
    c.fillStyle = '#a6ffff'
    c.fillRect(84, 57, 6, 22)
    c.fillRect(67, 19, 32, 7)
  })
  env.mapping = T.EquirectangularReflectionMapping
  scene.environment = env
  scene.environmentIntensity = 0.48
  return { goldLight, top, glow }
}

function plateMark(kind, index) {
  return image(256, 256, (c, w, h) => {
    c.translate(w / 2, h / 2)
    c.strokeStyle = '#fff6cf'
    c.fillStyle = '#fff6cf'
    c.lineWidth = 5
    for (let k = 0; k < 24; k++) {
      c.beginPath()
      c.moveTo(0, -116)
      c.lineTo(0, k % 3 ? -105 : -90)
      c.stroke()
      c.rotate(pi / 12)
    }
    c.textAlign = 'center'
    if (kind === 'echo') {
      c.font = '172px Title'
      c.fillText(String(index + 1), 0, 74)
    } else if (kind === 'duet') {
      for (let i = -3; i <= 3; i++) {
        const ht = [48, 70, 26, 14][Math.abs(i)]
        c.fillRect(i * 21 - 6, -ht, 12, ht * 2)
      }
    } else {
      c.lineWidth = 12
      c.beginPath()
      c.arc(0, 0, 42, 0, pi * 2)
      c.stroke()
      c.fillRect(-15, -15, 30, 30)
    }
  })
}
function plate(root, b, a, n, lens) {
  const group = joint(root, n.x, 0, n.z)
  const radius = a.kind === 'coil' ? 0.83 : 1.19
  b.drum(n.x, 0.03, n.z, radius * 1.09, 0.067, dark, 0, 0, false, true)
  b.drum(n.x, 0.065, n.z, radius * 1.042, 0.056, brass, 0, 0, false, true)
  b.drum(n.x, 0.092, n.z, radius, 0.069, steel, 0, 0, false, true)
  b.drum(n.x, 0.121, n.z, radius * 0.8, 0.023, dark, 0, 0, false, true)
  for (let j = 0; j < 16; j++) {
    const theta = (2 * pi * j) / 16
    b.drum(
      n.x + Math.sin(theta) * radius * 0.9,
      0.132,
      n.z + Math.cos(theta) * radius * 0.9,
      0.037,
      0.027,
      0xa8bcc1,
    )
  }
  const ring = flat(group, 0, 0, 0.139, radius * 0.84, cream, 0.946)
  const label = tile(group, plateMark(a.kind, n.index), 0, 0.143, 0, radius * 1.57, radius * 1.57, -half)
  const halo = lamp(group, lens, 0, 0.153, 0, radius * 4.1, radius * 4.1, gold, 0.34)
  const echo = joint(group)
  if (a.kind === 'duet') {
    const b = new Batch()
    for (let i = 0; i < 6; i++) {
      const r = 0.22 + 0.052 * Math.sin(i * 0.88)
      b.drum(0, 0.32 + i * 0.14, 0, r, 0.028, teal, 0, 0, true, true)
    }
    b.gem(0, 1.36, 0, 0.22, 0.18, 0.22, teal, true)
    b.finish(echo)
  }
  return { ring, label, halo, echo }
}

function battery(root, b, a) {
  const group = joint(root)
  const pack = new Batch()
  pack.box(0, 0.64, 0, 1.22, 0.96, 1.06, 0xc46517)
  pack.box(0, 0.31, 0, 1.42, 0.27, 1.21, dark)
  for (const side of [-1, 1]) {
    pack.box(0.48 * side, 0.75, 0, 0.14, 1, 1.23, steel)
    pack.box(0, 0.73, 0.55 * side, 0.72, 0.52, 0.08, steel)
    for (let i = -1; i <= 1; i++) pack.light(i * 0.19, 0.73, 0.601 * side, 0.116, 0.27, 0.043, ice)
    for (const t of [-1, 1]) pack.drum(side * 0.63, 0.26, t * 0.35, 0.202, 0.17, brass, 0, half)
  }
  pack.drum(0, 1.15, 0, 0.27, 0.19, dark, 0, 0, false, true)
  pack.drum(0, 1.25, 0, 0.18, 0.05, teal, 0, 0, true, true)
  pack.finish(group)
  for (let i = 0; i < a.nodes.length - 1; i++) {
    const start = a.nodes[i],
      stop = a.nodes[i + 1]
    const x = (start.x + stop.x) / 2,
      z = (start.z + stop.z) / 2,
      distX = Math.abs(stop.x - start.x),
      distZ = Math.abs(stop.z - start.z)
    for (const side of [-1, 1]) {
      b.box(
        x + (distX ? 0 : side * 0.4),
        0.071,
        z + (distZ ? 0 : side * 0.4),
        distX || 0.12,
        0.076,
        distZ || 0.12,
        brass,
      )
    }
  }
  return group
}

function listener(root, lens) {
  const shadowPod = joint(root)
  shadow(shadowPod, lens, 2.75, 2.75)
  const group = joint(shadowPod)
  const pod = new Batch()
  pod.gem(0, 0, 0, 0.56, 0.48, 0.49, dark)
  pod.drum(0, 0.09, 0, 0.553, 0.24, 0xd7552d, 0, 0, false, true)
  pod.drum(0, 0.29, 0, 0.432, 0.17, steel)
  pod.drum(0, 0.393, 0, 0.28, 0.078, brass)
  pod.drum(0, 0.51, 0, 0.046, 0.3, brass)
  pod.gem(0, 0.68, 0, 0.082, 0.082, 0.082, coral, true)
  pod.drum(0, 0.03, 0.436, 0.284, 0.2, brass, half)
  pod.drum(0, 0.03, 0.558, 0.239, 0.094, dark, half)
  for (const side of [-1, 1]) {
    pod.drum(0.596 * side, 0, 0, 0.089, 0.41, steel, 0, half)
    pod.box(0.78 * side, -0.055, 0, 0.26, 0.55, 0.45, 0xb54922)
    pod.drum(0.78 * side, -0.345, 0, 0.135, 0.11, dark)
    pod.light(0.78 * side, -0.412, 0, 0.119, 0.061, 0.115, ice)
    for (let i = -1; i < 2; i++) pod.box(0.92 * side, 0.04 + i * 0.112, 0, 0.044, 0.054, 0.34, brass)
  }
  pod.finish(group)
  const eye = mesh(
    group,
    new T.SphereGeometry(0.163, 16, 10),
    new T.MeshBasicMaterial({ color: coral }),
    0,
    0.032,
    0.6,
  )
  const lensFlare = flare(group, lens, 0, 0.032, 0.775, 1.65, 0.83, coral, 0.88)
  const ray = mesh(
    shadowPod,
    new T.CylinderGeometry(0.12, 1.23, 1, 24, 1, true),
    new T.MeshBasicMaterial({
      color: 0xff6338,
      opacity: 0.11,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
    }),
  )
  const glow = lamp(shadowPod, lens, 0, 0.038, 0, 4, 4, 0xff5430, 0.55)
  const warning = flat(shadowPod, 0, 0, 0.17, 3.35, coral, 0.973, 0.91)
  const timer = flat(shadowPod, 0, 0, 0.179, 1, 0xffad6d, 0.941, 0.91)
  const burst = flat(shadowPod, 0, 0, 0.45, 1, 0xff4835, 0.945, 0.86)
  return { group, eye, shadowPod, lensFlare, ray, glow, warning, timer, burst }
}
function moveEye(view, e, s, t) {
  const a = s.underground.stations[e.id]
  const { group, shadowPod, lensFlare, eye, glow, warning, timer, burst, ray } = view
  shadowPod.visible = !a.solved || e.ally
  if (!shadowPod.visible) return
  shadowPod.position.set(e.x, 0, e.z)
  const awake = e.stun <= 0
  const y = awake ? 2.02 + 0.135 * Math.sin(t * 2.41 + e.id) : 0.58
  group.position.y = y
  group.rotation.set(
    awake ? 0.06 : 0.37,
    Math.atan2(s.p.x - e.x, s.p.z - e.z),
    awake ? 0.111 * Math.sin(t * 2.1) : -0.71,
  )
  const c = e.ally ? teal : awake ? (e.watch ? cream : coral) : ice
  lensFlare.material.color.setHex(c)
  eye.material.color.setHex(c)
  ray.visible = glow.visible = awake
  ray.material.color.setHex(e.ally ? teal : 0xff6338)
  glow.material.color.setHex(e.ally ? teal : 0xff5430)
  ray.scale.y = y
  ray.position.y = y * 0.5
  warning.visible = timer.visible = !!e.watch
  if (e.watch) timer.scale.setScalar(0.25 + (3.1 * e.watch) / (1.4 - s.underground.level * 0.19))
  burst.visible = !!e.burst
  if (e.burst) burst.scale.setScalar(3.35 * (1 - e.burst / 0.42))
}

function cacheReel(root, lens) {
  const tape = joint(root)
  const b = new Batch()
  b.box(0, 0, 0, 0.99, 0.626, 0.19, brass)
  b.box(0, 0.046, 0.1, 0.88, 0.392, 0.041, 0xffeeac)
  b.box(0, 0.032, 0.128, 0.72, 0.232, 0.044, steel)
  for (const side of [-1, 1]) {
    b.drum(side * 0.216, 0.03, 0.156, 0.102, 0.044, cream, half, 0, true)
    b.drum(side * 0.216, 0.03, 0.18, 0.044, 0.025, dark, half)
    for (const t of [-1, 1]) b.drum(side * 0.441, 0.263 * t, 0.101, 0.023, 0.032, dark, half)
  }
  b.light(0, -0.226, 0.113, 0.84, 0.051, 0.054, ice)
  b.finish(tape)
  const lensFlare = flare(tape, lens, 0, 0, 0, 3.2, 3.2, gold, 0.89)
  return { tape, lensFlare }
}

function bridge(root, a) {
  const deck = joint(root, 0, 0, a.z - 18)
  const b = new Batch()
  b.box(0, -0.29, -4, 3.59, 0.35, 8, steel)
  for (const side of [-1, 1]) {
    b.box(side * 1.69, -0.02, -4, 0.165, 0.19, 8, brass)
    b.light(side * 1.63, 0.071, -4, 0.066, 0.032, 8, gold)
    for (let i = 0; i < 6; i++)
      b.light(side * 0.17, 0.029, -1 - i * 1.15, 0.44, 0.022, 0.095, teal, 0, -side * 0.65)
  }
  for (let i = 0; i < 40; i++) b.box(0, -0.058, -0.1 - i * 0.2, 3.27, 0.121, 0.162, i % 5 ? 0x495862 : dark)
  b.finish(deck)
  const gate = joint(root, 0, 0, a.z - 17.87)
  const screen = new Batch()
  for (const y of [0.27, 0.94, 1.63, 2.31]) {
    screen.box(0, y, 0, 4.06, 0.12, 0.17, steel)
    screen.light(0, y, 0.09, 4.035, 0.046, 0.048, coral)
  }
  screen.box(0, 1.29, 0, 1.51, 0.65, 0.31, 0xc9482c)
  for (const side of [-1, 1]) screen.light(0, 1.29, 0.174, 0.58, 0.098, 0.044, cream, 0, 0, side * 0.74)
  screen.finish(gate)
  return { deck, gate }
}

function controls(parent, a, lens) {
  const root = joint(parent)
  const b = new Batch()
  const pads = a.nodes.map((n) => plate(root, b, a, n, lens))
  const cart = a.kind === 'coil' ? battery(root, b, a) : null
  const { deck, gate } = bridge(root, a)
  // The cable physically runs from every pressure plate into the relay cabinet.
  for (const [j, n] of a.nodes.entries()) {
    const side = n.x === 0 ? (j % 2 ? -1 : 1) : Math.sign(n.x)
    const x = n.x + side * 0.41
    b.wire(
      [
        [x, 0.061, n.z - 0.6],
        [x, 0.062, n.z - 1.52],
        [x + side * 0.21, 0.061, n.z - 2.19],
        [side * (3.23 + j * 0.95), 0.064, a.z - 16],
        [side * (3.23 + j * 0.95), 0.48, a.z - 17.41],
      ],
      0.043,
      0x283d4d,
    )
  }
  b.finish(root)
  const eye = listener(root, lens)
  return { root, pads, deck, gate, eye, cart }
}

function beams(root, u) {
  // Light filtered through the gaps in the old concourse ceiling.
  const faces = []
  for (const station of u.stations)
    for (const side of [-1, 1])
      for (const z of [-4.1, -13.6]) {
        const g = new T.CylinderGeometry(0.21, 1.59, 7.68, 18, 1, true)
        g.rotateZ(-side * 0.18).translate(side * 5.05, 3.42, station.z + z)
        faces.push(g)
      }
  const g = T.mergeGeometries(faces)
  faces.forEach((f) => f.dispose())
  const m = new T.ShaderMaterial({
    side: T.FrontSide,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying vec2 lamp;varying vec3 N,V;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        N=normalMatrix*normal;
        V=-p.xyz;lamp=uv;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec2 lamp;varying vec3 N,V;
      void main(){
        float f=pow(max(0.,dot(normalize(V),normalize(N))),2.);
        float a=f*smoothstep(.03,.24,lamp.y)*(.09+.21*lamp.y);
        gl_FragColor=vec4(.61,.76,.86,a);
      }`,
  })
  mesh(root, g, m)
}
function beaconMark(parent, n) {
  const map = image(192, 224, (c, w, h) => {
    c.fillStyle = '#0c2135ed'
    c.beginPath()
    c.moveTo(96, 4)
    c.lineTo(174, 47)
    c.lineTo(174, 139)
    c.lineTo(96, 186)
    c.lineTo(18, 139)
    c.lineTo(18, 47)
    c.closePath()
    c.fill()
    c.strokeStyle = '#ffc65f'
    c.lineWidth = 8
    c.stroke()
    c.fillStyle = '#ffdc82'
    c.font = '117px Title'
    c.textAlign = 'center'
    c.fillText(String(n + 1), 95, 141)
    c.beginPath()
    c.moveTo(63, 188)
    c.lineTo(96, 221)
    c.lineTo(129, 188)
    c.lineTo(96, 203)
    c.closePath()
    c.fill()
  })
  const a = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthWrite: false }))
  parent.add(a)
  return a
}
function guideArrow(ctx) {
  ctx.fillStyle = '#ffdf7d'
  ctx.beginPath()
  ctx.moveTo(128, 16)
  ctx.lineTo(225, 138)
  ctx.lineTo(169, 127)
  ctx.lineTo(169, 218)
  ctx.lineTo(87, 218)
  ctx.lineTo(87, 127)
  ctx.lineTo(31, 138)
  ctx.closePath()
  ctx.fill()
}
function clockDust(parent, small) {
  const r = random(2117),
    p = []
  for (let i = 0; i < (small ? 230 : 850); i++) p.push(r() * 16 - 8, 0.55 + r() * 7, r() * 40 - 20)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { seconds: { value: 0 } },
    vertexShader: `
      uniform float seconds;varying float shade;
      void main(){
        vec3 q=position+vec3(.24*sin(position.y+seconds*.78),.31*sin(seconds+position.x),.15*cos(seconds+position.z));
        vec4 p=modelViewMatrix*vec4(q,1.);
        gl_Position=projectionMatrix*p;gl_PointSize=clamp(14./max(1.,-p.z),1.,3.);
        shade=.6*smoothstep(0.,3.,-p.z)*(1.-smoothstep(3.,14.,-p.z));}`,
    fragmentShader: `
      varying float shade;
      void main(){gl_FragColor=vec4(.99,.76,.45,shade*(1.-smoothstep(.14,.49,distance(gl_PointCoord,vec2(.5)))));}`,
  })
  const cloud = new T.Points(g, m)
  parent.add(cloud)
  return cloud
}

function clearDepot(root) {
  const resources = new Set()
  root.traverse((o) => {
    if (o.geometry) resources.add(o.geometry)
    if (o.material) {
      if (o.material.map) resources.add(o.material.map)
      resources.add(o.material)
    }
  })
  for (const r of resources) r.dispose()
  root.clear()
}
export class Underpass {
  constructor() {
    this.scene = new T.Scene()
    this.group = joint(this.scene)
    this.camera = new T.PerspectiveCamera(60, 1, 0.065, 136)
    this.bot = createMomo()
    this.group.add(this.bot.root)
    this.hall = joint(this.group)
    this.lights = rigLighting(this.scene)
    this.scene.background = new T.Color(0x0e2633)
  }
  rebuild(u, small) {
    clearDepot(this.hall)
    this.level = u.level
    const lens = softLens()
    this.depot = buildDepot(this.hall, u)
    this.stations = u.stations.map((a) => controls(this.hall, a, lens))
    this.steam = clockDust(this.hall, small)
    this.marks = [0, 1, 2].map((i) => beaconMark(this.hall, i))
    beams(this.hall, u)
    this.scene.fog = new T.FogExp2([0x0e2c38, 0x142749, 0x322035][u.level], 0.026)
    this.cache = cacheReel(this.hall, lens)
    this.beacon = flat(this.hall, 0, 0, 0.165, 1.35, gold, 0.971, 0.82)
    this.arrow = tile(this.hall, image(256, 256, guideArrow), 0, 0.169, 0, 1.83, 1.83, -half)
    this.wave = flat(this.hall, 0, 0, 0.24, 1, ice, 0.957, 0.88)
    this.shadow = shadow(this.hall, lens, 3.8, 2.6)
    this.contact = shadow(
      this.hall,
      image(128, 128, (ctx) => {
        const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 63)
        g.addColorStop(0, 'white')
        g.addColorStop(0.48, '#fffffff3')
        g.addColorStop(1, '#ffffff00')
        ctx.fillStyle = g
        ctx.fillRect(0, 0, 128, 128)
      }),
      1.17,
      0.78,
    )
    this.contact.material.opacity = 0.68
    this.spill = lamp(this.hall, lens, 0, 0.031, 0, 2.15, 2.15, ice, 0.37)
    this.audio = joint(this.hall, 0, 0, u.exit.z)
    flare(this.audio, lens, 0, 3.98, -1.93, 5.99, 1.92, 0xff5628, 0.47)
    for (const side of [-1, 1]) {
      flare(this.audio, lens, side * 1.76, 2.52, -2.18, 1.62, 5.8, teal, 0.35)
      shadow(this.audio, lens, 4.4, 2.75, side * 2.7, -1.71)
    }
    shadow(this.audio, lens, 5.9, 2.32, 0, -1.16)
    // Batch lamp flares on the walls into one transparent mesh.
    const stamps = []
    for (const [x, y, z] of this.depot.glows) {
      const g = new T.PlaneGeometry(2.42, 2.42)
      g.rotateY(-Math.sign(x) * 0.62).translate(x, y - 0.03, z)
      stamps.push(g)
    }
    const halo = T.mergeGeometries(stamps)
    stamps.forEach((g) => g.dispose())
    mesh(
      this.hall,
      halo,
      new T.MeshBasicMaterial({
        map: lens,
        color: 0xffb969,
        side: T.DoubleSide,
        transparent: true,
        depthWrite: false,
        opacity: 0.76,
        blending: T.AdditiveBlending,
      }),
    )
  }
  frame(world, s, dt, options) {
    const u = s.underground,
      p = s.p,
      t = options.still ? 0 : u.elapsed,
      c = this.camera
    if (this.level !== u.level) this.rebuild(u, world.small)
    world.vfx.length = 0
    const aspect = innerWidth / innerHeight,
      narrow = aspect < 0.92
    const aim = Math.sin(s.view),
      forward = -Math.cos(s.view)
    const back = narrow ? 7.1 : 5.3
    const y = Math.max(0, p.y)
    c.aspect = aspect
    c.fov = (narrow ? 73 : 56) + (options.high ? 7 : 0)
    c.updateProjectionMatrix()
    c.position.set(
      clamp(p.x - aim * back, -7.79, 7.79),
      (options.high ? 4.94 : narrow ? 4.12 : 3.24) + y * 0.75,
      clamp(p.z - forward * back, u.exit.z - 1.38, 7.8),
    )
    // When a wall takes away camera distance, reduce look-ahead in the
    // same proportion. A constant lead here cropped Momo when looking back.
    for (const a of u.stations) {
      const z = a.z - 17.86
      if ((p.z - z) * (c.position.z - z) <= 0) {
        const crossing = clamp((z - p.z) / (c.position.z - p.z || 1), 0, 1)
        const x = p.x + (c.position.x - p.x) * crossing
        if (!a.solved || Math.abs(x) > 1.64) c.position.z = z + Math.sign(p.z - z || 1) * 0.97
        else c.position.y = Math.min(5.39, c.position.y)
      }
      if (Math.abs(c.position.z - z) < 0.88 && Math.abs(c.position.x) > 1.69)
        c.position.z = z + Math.sign(p.z - z || 1) * 0.97
    }
    const roof = 3.15 + 5.45 * Math.sqrt(1 - (c.position.x / 8.6) ** 2)
    c.position.y = Math.min(c.position.y, roof - 0.72)
    const dx = p.x - c.position.x,
      dz = p.z - c.position.z
    const lead = clamp((Math.hypot(dx, dz) - 1.69) / (back - 1.69), 0, 1)
    c.lookAt(p.x + dx * lead * 0.45, 0.72 + 0.26 * lead + y * (1 - 0.2 * lead), p.z + dz * lead * 0.45)
    c.updateMatrixWorld()
    const { goldLight, top, glow } = this.lights
    const zone = u.stations[u.zone]
    const nearGoal = s.target || u.exit
    top.position.set(0, 4.92, p.z - 3.55)
    glow.position.set(p.x + 0.3, y + 2.26, p.z + 1.63)
    goldLight.position.set(nearGoal.x, 1.93, nearGoal.z + 0.25)
    goldLight.intensity = zone.solved ? 42 : 24
    for (const clock of this.depot.clocks) clock.value = t
    this.steam.position.z = p.z
    this.steam.material.uniforms.seconds.value = t
    const motion =
      p.flash > 0
        ? 'Ability'
        : p.hurt > 0
          ? 'Worried'
          : p.y > 0.08
            ? 'Flight'
            : p.speed > 0.06
              ? 'Run'
              : 'Idle'
    const padRadius = zone.kind === 'coil' ? 0.83 : 1.19
    const riser = zone.nodes.some((n) => dist(p, n) < padRadius) ? 0.11 : 0
    this.bot.show(p, dt, motion, 1.16, p.y + 0.027 + riser, p.hurt > 0 ? 0x8f2b15 : 0, 1.28)
    this.contact.position.set(p.x, 0.047 + riser, p.z)
    this.contact.visible = y < 0.15
    this.shadow.position.set(p.x - 0.095, 0.044 + riser, p.z + 0.09)
    this.shadow.material.opacity = 1 / (1 + 0.3 * y)
    this.spill.position.set(p.x, 0.052, p.z)
    const depth = zone.z - p.z
    this.shadow.visible = this.spill.visible = !(depth > 18 && depth < 26 && Math.abs(p.x) > 1.8)
    this.wave.visible = !!(p.flash > 0 && u.pulse)
    if (this.wave.visible) {
      this.wave.position.set(u.pulse.x, u.pulse.y + 0.31, u.pulse.z)
      this.wave.scale.setScalar(0.6 + 5.6 * (1 - p.flash / 0.56))
      this.wave.material.opacity = p.flash / 0.56
    }
    const { tape, lensFlare } = this.cache
    tape.visible =
      !s.save.frequency.below.secrets[u.level] && (u.clue || u.revealed > 0 || dist(p, u.cache) < 5.3)
    if (tape.visible) {
      tape.position.set(u.cache.x, u.cache.y + Math.sin(t * 2.2) * 0.11, u.cache.z)
      tape.rotation.set(0.09, t * 0.82, 0.14)
      lensFlare.material.opacity = 0.65 + 0.23 * Math.cos(t * 2.5)
    }
    for (const [i, a] of u.stations.entries()) {
      const view = this.stations[i]
      view.root.visible = Math.abs(a.z - 9 - p.z) < 39
      if (!view.root.visible) continue
      this.depot.headers[i].position.y = 4.82 + a.bridge * 2.14
      view.gate.visible = a.bridge < 1
      view.gate.position.y = -2.8 * a.bridge
      view.deck.visible = a.bridge > 0
      view.deck.scale.z = Math.max(0.001, a.bridge)
      if (view.cart) view.cart.position.set(a.cart.x, 0, a.cart.z)
      for (const [j, n] of a.nodes.entries()) {
        const v = view.pads[j]
        const current = s.target === n
        const color = a.flash > 0 ? coral : current ? gold : n.lit ? teal : ice
        v.label.material.color.setHex(color)
        v.ring.material.color.setHex(color)
        v.halo.material.color.setHex(color)
        v.halo.material.opacity = current ? 0.49 + 0.14 * Math.sin(t * 3) : n.lit ? 0.38 : 0.12
        v.echo.visible = n.lit && !a.solved
        v.echo.position.y = 0.053 * Math.cos(t * 3 + j)
      }
      moveEye(view.eye, u.drones[i], s, t)
    }
    for (const [i, mark] of this.marks.entries()) {
      const range = dist(p, nearGoal)
      mark.visible = zone.kind === 'echo' && !zone.solved && nearGoal === zone.nodes[i] && range > 1.55
      if (!mark.visible) continue
      const size = clamp(range * 0.085, 0.72, 1.1) * (narrow ? 1.26 : 1)
      mark.scale.set(size, size * 1.167, 1)
      mark.position.set(nearGoal.x, 1.11 + 0.092 * Math.sin(t * 2.5), nearGoal.z)
      mark.material.opacity = clamp((range - 1.55) / 0.95, 0, 1)
    }
    this.beacon.position.set(nearGoal.x, 0.181, nearGoal.z)
    this.beacon.scale.setScalar(
      (zone.kind === 'coil' && !zone.solved ? 1.18 : 1.48) + 0.08 * Math.sin(t * 3.48),
    )
    this.arrow.visible = zone.kind === 'coil' && !zone.solved && !zone.timer
    if (this.arrow.visible) {
      this.arrow.position.set(nearGoal.x, 0.19, nearGoal.z)
      this.arrow.rotation.z = -Math.atan2(zone.cart.x - nearGoal.x, nearGoal.z - zone.cart.z)
    }
    world.gl.render(this.scene, c)
  }
}
