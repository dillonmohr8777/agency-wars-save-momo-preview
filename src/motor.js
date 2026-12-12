import { tyreSpray } from './auto-spray.js'
import { chassis, coachwork, wheelWells, attachWheels } from './auto-coachwork.js'
import { createStudio } from './auto-studio.js'
import * as T from '../vendor/three.js'
import { clamp } from './city.js'
import { bloomTexture } from './harbor.js'

import { fleet, finishes, models } from './fleet.js'
export { fleet, finishes }
export const traffic = ['sedan', 'muscle', 'pickup', 'utility', 'sedan', 'clubsport', 'van']
const carbon = new T.MeshStandardMaterial({ color: 0x171b21, metalness: 0.51, roughness: 0.34 })
const silver = new T.MeshStandardMaterial({ color: 0xb5c5d1, metalness: 0.87, roughness: 0.17 })
const black = new T.MeshStandardMaterial({ color: 0x06080c, metalness: 0.14, roughness: 0.67 })
const white = new T.MeshBasicMaterial({ color: 0xffedd8 })
const red = new T.MeshBasicMaterial({ color: 0xe81224 })
const kit = new Map()
const shadowMap = (() => {
  const c = document.createElement('canvas')
  c.width = 192
  c.height = 384
  const ctx = c.getContext('2d')
  // The analytic penumbra also works on WebKit without canvas blur filters.
  const mask = ctx.createImageData(c.width, c.height)
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      const dx = Math.max(0, Math.abs(x - 96) - 25)
      const dz = Math.max(0, Math.abs(y - 192) - 112)
      const t = clamp((Math.hypot(dx, dz) - 22) / 48, 0, 1)
      mask.data[(y * c.width + x) * 4 + 3] = Math.round(248 * (1 - t * t * (3 - 2 * t)))
    }
  }
  ctx.putImageData(mask, 0, 0)
  return new T.CanvasTexture(c)
})()
const shade = new T.MeshBasicMaterial({
  map: shadowMap,
  color: 0x020610,
  transparent: true,
  opacity: 0.82,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -1,
})
const floor = new T.PlaneGeometry()
const glow = new T.MeshBasicMaterial({
  map: bloomTexture(),
  transparent: true,
  blending: T.AdditiveBlending,
  depthWrite: false,
  color: 0xff2204,
})
const cone = new T.MeshBasicMaterial({
  map: bloomTexture(),
  transparent: true,
  blending: T.AdditiveBlending,
  depthWrite: false,
  color: 0xffddae,
  opacity: 0.5,
})
function textPlate(title, brand = false) {
  const c = document.createElement('canvas')
  c.width = 768
  c.height = brand ? 84 : 306
  const ctx = c.getContext('2d')
  ctx.textAlign = 'center'
  if (brand) {
    ctx.fillStyle = '#d4d7da'
    ctx.font = 'bold 56px sans-serif'
    ctx.shadowColor = 'black'
    ctx.shadowOffsetY = 4
    ctx.fillText(title, 384, 63, 728)
  } else {
    ctx.fillStyle = '#16191f'
    ctx.fillRect(0, 0, 768, 306)
    ctx.fillStyle = '#edead7'
    ctx.fillRect(14, 13, 740, 280)
    ctx.fillStyle = '#213753'
    ctx.fillRect(14, 13, 740, 58)
    ctx.fillStyle = '#fff8ec'
    ctx.font = 'bold 39px sans-serif'
    ctx.fillText('P E N N S Y L V A N I A', 384, 58)
    ctx.fillStyle = '#e7ab2f'
    ctx.fillRect(14, 246, 740, 47)
    ctx.fillStyle = '#162940'
    ctx.font = 'bold 165px Label,sans-serif'
    ctx.fillText(title, 384, 224, 646)
    ctx.font = 'bold 32px sans-serif'
    ctx.fillText('AGENCY WARS', 384, 281)
    for (const x of [75, 693])
      for (const y of [48, 264]) {
        ctx.beginPath()
        ctx.arc(x, y, 9, 0, Math.PI * 2)
        ctx.fill()
      }
  }
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 6
  return new T.MeshBasicMaterial({
    map,
    alphaTest: 0.18,
    side: T.DoubleSide,
    color: brand ? 0xaeafb2 : 0xdde5f5,
  })
}
function projection(root, mat, x, y, z, w, h) {
  const m = new T.Mesh(floor, mat)
  m.rotation.y = Math.PI
  m.position.set(x, y, z)
  m.scale.set(w, h, 1)
  root.add(m)
  return m
}
function trimFor(model) {
  if (kit.has(model)) return kit.get(model)
  const root = new T.Group(),
    bins = new Map()
  const add = (geometry, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    if (!bins.has(mat)) bins.set(mat, [])
    const shape = geometry.index ? geometry.toNonIndexed() : geometry
    shape.deleteAttribute('uv')
    shape.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)))
    shape.translate(x, y, z)
    bins.get(mat).push(shape)
  }
  const bar = (mat, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) =>
    add(new T.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz)
  const pipe = (mat, x, y, z, r, tube) => add(new T.TorusGeometry(r, tube, 8, 28), mat, x, y, z)
  const light = (mat, points, r) => {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    add(new T.TubeGeometry(path, 24, r, 7, false), mat, 0, 0, 0)
  }
  if (model === 'vantage') {
    // Twin booms sweep outwards to a tapered carbon airfoil above the rear deck.
    for (const side of [-1, 1]) {
      const x = side * 0.519
      bar(carbon, x, 1.006, -1.969, 0.036, 0.282, 0.145, 0.52)
      bar(silver, x - side * 0.021, 1.017, -1.958, 0.008, 0.18, 0.034, 0.52)
      bar(black, side * 0.947, 1.13, -1.979, 0.025, 0.148, 0.391, -0.16)
      bar(red, side * 0.963, 1.132, -1.98, 0.006, 0.018, 0.355, -0.16)
      for (let i = 0; i < 12; i++) {
        const u = (i + 0.5) / 12
        bar(
          carbon,
          side * 0.945 * u,
          1.115 + 0.023 * u * u,
          -2.109 + 0.136 * u * u,
          0.086,
          0.044 - 0.018 * u,
          0.263 - 0.057 * u,
          0.105,
          side * (-0.279 * u),
          side * 0.044 * u,
        )
      }
      const tail = [
        [0.24, 0.788, -2.226],
        [0.58, 0.802, -2.167],
        [0.83, 0.824, -2.08],
        [0.916, 0.846, -2.014],
      ].map(([x, y, z]) => [x * side, y, z])
      light(black, tail, 0.041)
      light(
        red,
        tail.map(([x, y, z]) => [x, y + 0.008, z - 0.036]),
        0.012,
      )
      light(
        red,
        tail.map(([x, y, z]) => [x, y - 0.014, z - 0.04]),
        0.006,
      )
      for (let j = 0; j < 4; j++) {
        const q = 0.65 + j * 0.049
        bar(
          carbon,
          side * q,
          0.506,
          -2.254 + q * q * 0.12,
          0.026,
          0.153,
          0.043,
          -0.24,
          -side * 0.218,
          side * 0.3,
        )
      }
      for (const j of [-1, 1]) {
        const u = side * (0.602 + j * 0.077)
        add(new T.CylinderGeometry(0.071, 0.063, 0.157, 28), silver, u, 0.266, -2.207, Math.PI / 2)
        pipe(silver, u, 0.266, -2.292, 0.066, 0.008)
        add(new T.CircleGeometry(0.062, 28), black, u, 0.266, -2.296, 0, Math.PI)
      }
      for (let j = 0; j < 3; j++)
        bar(carbon, side * (0.149 + 0.113 * j), 0.18, -2.144, 0.028, 0.122, 0.373, 0.13)
      bar(carbon, side * 0.91, 0.174, -0.154, 0.136, 0.052, 1.95)
      bar(silver, side * 0.98, 0.19, -0.154, 0.005, 0.008, 1.87)
      light(
        carbon,
        [
          [0, 0.154, 2.263],
          [0.39 * side, 0.15, 2.235],
          [0.63 * side, 0.144, 2.135],
          [0.76 * side, 0.149, 2.05],
          [0.876 * side, 0.158, 1.854],
        ],
        0.024,
      )
    }
    light(
      carbon,
      [
        [-0.88, 0.176, -2.14],
        [-0.33, 0.148, -2.272],
        [0, 0.15, -2.276],
        [0.33, 0.148, -2.272],
        [0.88, 0.176, -2.14],
      ],
      0.039,
    )
    bar(carbon, 0, 0.514, -2.257, 0.481, 0.207, 0.067)
    projection(root, textPlate('M0MO 360'), 0, 0.515, -2.296, 0.444, 0.177)
    projection(root, textPlate('M E R I D I A N', true), 0, 0.713, -2.251, 0.31, 0.034)
    bar(red, 0, 1.116, -2.246, 0.384, 0.015, 0.015)
  } else {
    const [height, z, span, c] = {
      clubsport: [0.486, -2.28, 0.634, 0.807],
      muscle: [0.49, -2.326, 0.665, 0.857],
      utility: [0.91, -2.364, 0.78, 1.064],
      sedan: [0.523, -2.472, 0.617, 0.871],
      van: [0.545, -2.627, 0.8, 1.035],
      pickup: [0.898, -2.606, 0.783, 1.117],
    }[model]
    bar(black, 0, height, z + 0.049, 0.44, 0.184, 0.132)
    const [badgeHeight, badgeZ] = {
      clubsport: [0.66, -2.271],
      muscle: [0.707, -2.362],
      utility: [1.17, -2.391],
      pickup: [1.12, -2.617],
      sedan: [0.87, -2.337],
      van: [1.31, -2.588],
    }[model]
    const name = models[fleet.indexOf(model)].toUpperCase().split('').join(' ')
    projection(root, textPlate(name, true), 0, badgeHeight, badgeZ, 0.42, 0.046).name = 'Badge'
    projection(
      root,
      textPlate(model === 'van' ? 'MOVE 360' : 'AW ' + (300 + fleet.indexOf(model) * 73)),
      0,
      height,
      z - 0.021,
      0.395,
      0.158,
    )
    for (const side of [-1, 1]) {
      const tall = ['utility', 'van', 'pickup'].includes(model)
      const [level, near, mid, far] = {
        clubsport: [0.591, 2.08, 2.028, 1.88],
        muscle: [0.733, 2.157, 2.169, 2.126],
        utility: [0.998, 2.356, 2.321, 2.208],
        pickup: [1.176, 2.583, 2.548, 2.466],
        sedan: [0.73, 2.34, 2.271, 2.126],
        van: [0.929, 2.53, 2.5, 2.379],
      }[model]
      const running = [
        [side * 0.5, level, near],
        [side * 0.616, level, mid],
        [side * 0.78, level + 0.019, far],
      ]
      if (model === 'muscle') {
        for (const [x, z] of [
          [0.57, 2.168],
          [0.732, 2.142],
        ]) {
          add(new T.CylinderGeometry(0.064, 0.065, 0.086, 20), black, x * side, 0.702, z - 0.023, Math.PI / 2)
          pipe(white, x * side, 0.702, z + 0.023, 0.045, 0.009)
        }
      } else {
        light(black, running, 0.028)
        light(
          white,
          running.map(([x, y, z]) => [x, y + 0.011, z + 0.022]),
          0.011,
        )
      }
      if (!tall) {
        const depth = { clubsport: -2.158, muscle: -2.235, sedan: -2.345 }[model]
        add(
          new T.CylinderGeometry(0.064, 0.072, 0.19, 24),
          silver,
          0.58 * side,
          0.319,
          depth + 0.03,
          Math.PI / 2,
        )
        pipe(silver, 0.58 * side, 0.319, depth - 0.068, 0.07, 0.009)
        add(new T.CircleGeometry(0.063, 24), black, 0.58 * side, 0.319, depth - 0.07, 0, Math.PI)
      }
      if (tall) {
        const depth = { utility: -2.29, van: -2.563, pickup: -2.6 }[model]
        bar(black, span * side, c, depth + 0.048, 0.108, 0.352, 0.154, 0, -side * 0.32)
        bar(red, span * side, c, depth - 0.033, 0.072, 0.298, 0.027, 0, -side * 0.32)
        bar(white, span * side, c - 0.085, depth - 0.047, 0.072, 0.022, 0.009, 0, -side * 0.32)
      } else {
        const z0 = { clubsport: -2.106, muscle: -2.242, sedan: -2.294 }[model]
        const rake = { clubsport: 0.322, muscle: 0.131, sedan: 0.54 }[model]
        const strip = [-1, -0.52, 0, 0.5, 1].map((q) => [
          side * (span + q * 0.149),
          c + 0.014 * q,
          z0 + q * 0.149 * rake + 0.025 * q * q,
        ])
        light(black, strip, 0.048)
        light(
          red,
          strip.map(([x, y, z]) => [x, y + 0.011, z - 0.046]),
          0.013,
        )
        light(
          red,
          strip.map(([x, y, z]) => [x, y - 0.016, z - 0.044]),
          0.006,
        )
      }
    }
  }
  for (const [mat, geos] of bins) {
    const piece = new T.Mesh(T.mergeGeometries(geos), mat)
    piece.castShadow = true
    piece.receiveShadow = true
    root.add(piece)
    for (const g of geos) g.dispose()
  }
  kit.set(model, root)
  return root
}
const groundMesh = (mat, x, z, width, length) => {
  const m = new T.Mesh(floor, mat)
  m.position.set(x, 0.036, z)
  m.rotation.x = -Math.PI / 2
  m.scale.set(width, length, 1)
  return m
}
function refinish(m, env) {
  m.envMap = env
  m.envMapIntensity = 1.04
  if (m.name === 'Glass') {
    m.color.setHex(0x193247)
    m.metalness = 0.36
    m.opacity = 0.69
    m.roughness = 0.09
    m.depthWrite = false
  }
  if (m.name === 'Carbon') {
    m.color.setHex(0x21262a)
    m.metalness = 0.74
    m.roughness = 0.24
  }
  if (m.name === 'Lacquer') {
    m.clearcoat = 1
    m.clearcoatRoughness = 0.105
    m.roughness = 0.201
    m.metalness = 0.66
    m.envMapIntensity = 1.54
  }
  if (m.name === 'Alloy' || m.name === 'Polished') m.envMapIntensity = 1.96
  if (m.name === 'Amber') m.emissiveIntensity = 0.08
  m.needsUpdate = true
}

export function createVehicle(source, model, env, full = true) {
  const root = new T.Group(),
    suspension = new T.Group(),
    shell = source.scene.clone(true)
  const detail = full || model === 'vantage'
  const paint = [],
    shaders = [],
    lamps = [],
    axles = [],
    haze = []
  const sports = model === 'vantage'
  const moving = [],
    grade = new T.Group()
  root.add(grade)
  grade.add(suspension)
  const info = chassis(model, shell.children[0].userData)
  const length = info.length || 4.54,
    radius = info.radius || 0.394
  const span = info.width || 2.05
  for (const n of [...shell.children]) {
    const w = n.name.match(/^(Wheel|Brake)([0-3])$/)
    if (w) {
      const pivot = new T.Group()
      grade.add(pivot)
      pivot.position.copy(n.position)
      n.position.set(0, 0, 0)
      pivot.add(n)
      if (+w[2] < 2) axles.push(pivot)
      if (w[1] === 'Wheel') moving.push(n)
    }
  }
  suspension.add(shell)
  grade.traverse((o) => {
    if (!o.isMesh) return
    const m = (o.material = o.material.clone())
    refinish(m, env)
    o.castShadow = detail && m.name !== 'Glass'
    o.receiveShadow = true
    if (m.name === 'RearLight') lamps.push(m)
    if (m.name === 'Lacquer') paint.push(m.color)
    if (!sports) {
      const finish = coachwork(m, model, info, detail)
      if (detail) o.geometry = wheelWells(o.geometry, info)
      else shaders.push(finish.motion)
      if (model !== 'van') paint.push(finish.paint)
      m.envMapIntensity = 1.06
    }
  })
  if (detail && !sports) attachWheels(grade, model, info, env, axles, moving)
  const tail = new T.MeshBasicMaterial({ color: 0xff0823 })
  const trim = trimFor(model).clone(true)
  trim.traverse((o) => {
    if (o.name === 'Badge') o.visible = detail
    if (!detail) o.castShadow = false
    if (o.material === red) o.material = tail
    else if (o.material?.isMeshStandardMaterial) {
      o.material = o.material.clone()
      o.material.envMap = env
    }
  })
  suspension.add(trim)
  grade.add(groundMesh(shade, 0, 0, span * 1.36, length * 1.2))
  for (const x of [-1, 1]) {
    if (detail) {
      const light = groundMesh(glow.clone(), x * 0.64, -length * 0.52, 0.92, 1.67)
      haze.push(light)
      grade.add(light)
      const beam = groundMesh(cone.clone(), x * 0.61, length * 0.5 + 2.21, 2.58, 6.45)
      beam.name = 'BeamPool'
      grade.add(beam)
      for (const z of info.wheels || [-1.61, 1.3])
        grade.add(groundMesh(shade, x * (info.track || 0.876), z, 0.46, 0.87))
    }
  }
  // Urban daylight reflections wash out the paint under the night lamps.
  // Store each material once, including the shared set of four wheel rims.
  const reflections = new Map()
  grade.traverse(({ material }) => {
    if (material?.envMap) reflections.set(material, material.envMapIntensity)
  })
  let spray,
    previousNight = false
  const beams = grade.children.filter((m) => m.name === 'BeamPool')
  let wheel = 0,
    steer = 0,
    roll = 0,
    pitch = 0,
    lastSpeed = 0,
    rebound = 0,
    transfer = 0,
    prior = null
  root.drive = (p, dt, paintHex, isPlayer, night, angleX = 0, angleZ = 0) => {
    const speed = p.speed || 0
    if (previousNight !== Boolean(night)) {
      previousNight = Boolean(night)
      for (const [m, intensity] of reflections) {
        m.envMapIntensity = intensity * (night ? 0.29 : 1)
      }
    }
    if (paintHex !== prior) {
      for (const coat of paint) coat.setHex(paintHex)
      prior = paintHex
    }
    const r = Math.min(1, dt * 11)
    const accel = clamp((speed - lastSpeed) / Math.max(0.01, dt), -22, 16)
    lastSpeed = speed
    const brake = isPlayer && (p.braking || accel < -8 || p.drift)
    wheel = (wheel + (speed * dt) / radius) % (Math.PI * 2)
    steer += ((p.steering || 0) * (detail && !sports ? -0.29 : -0.44) - steer) * r
    // Damped load transfer with the tyres fixed to the surface. Limit the
    // integration step on slow frames so the springs cannot run away.
    const interval = Math.min(0.06, dt)
    const dive = clamp(-accel * 0.00152, -0.029, 0.033)
    const lean = steer * clamp(speed * 0.006, -0.082, 0.082)
    rebound += ((dive - pitch) * 186 - rebound * 21) * interval
    transfer += ((lean - roll) * 155 - transfer * 18) * interval
    pitch += rebound * interval
    roll += transfer * interval
    for (const n of moving) n.rotation.x = wheel
    for (const n of axles) n.rotation.y = steer
    for (const q of shaders) q.value = wheel
    grade.rotation.set(angleX, 0, angleZ)
    suspension.rotation.set(pitch, 0, roll)
    if (isPlayer && (spray || p.drift || ((night || brake) && Math.abs(speed) > 6))) {
      spray ??= tyreSpray(root, info.track || 0.876, info.wheels?.[1] ?? -1.61)
      spray(dt, p, night, brake, grade)
    }
    for (const l of lamps) l.emissiveIntensity = brake ? 4.4 : 1.48
    tail.color.setHex(brake ? 0xff5341 : 0xe5071b)
    for (const h of haze) {
      h.material.color.setHex(p.nitro ? 0x308eff : 0xff2204)
      h.material.opacity = brake ? 0.94 : p.nitro ? 0.68 : night ? 0.31 : 0.052
    }
    for (const b of beams) b.material.opacity = night ? 0.58 : 0.041
  }
  root.name = model
  return root
}
export class Fleet {
  constructor(scene, models, env) {
    this.scene = scene
    this.models = models
    this.env = env
    this.pool = new Map()
  }
  begin() {
    for (const group of this.pool.values()) {
      group.used = 0
      for (const n of group.children) n.visible = false
    }
  }
  car(model, color, p, player, dt, night, height, slope) {
    const key = model + (player ? '-player' : '')
    if (!this.pool.has(key)) this.pool.set(key, { children: [], used: 0 })
    const group = this.pool.get(key)
    let car = group.children[group.used++]
    if (!car) {
      car = createVehicle(this.models.get(model).value, model, this.env, Boolean(player))
      this.scene.add(car)
      group.children.push(car)
    }
    car.position.set(p.x, height, p.z)
    car.rotation.y = Math.PI - (p.yaw || 0)
    car.visible = true
    car.drive(p, dt, color, player, night, ...slope)
    return car
  }
}

export class Showroom {
  constructor(models) {
    this.camera = new T.PerspectiveCamera(34, 1, 0.07, 100)
    const sc = (this.scene = new T.Scene())
    this.studio = createStudio(sc)
    this.motor = new Fleet(sc, models, this.studio.probe)
  }
  draw(gl, choice, paint, t, dt, small = false) {
    const c = this.camera
    const ratio = innerWidth / innerHeight
    const h = [0.635, 0.63, 0.72, 0.915, 0.99, 0.73, 1.195][choice]
    const length = [4.57, 4.55, 4.72, 4.95, 5.47, 4.93, 5.25][choice]
    // A longer lens keeps the rear bumper, roof and front wheels in proportion.
    const d = 9.2
    c.position.set(d * Math.sin(t), h + d * 0.166, -d * Math.cos(t))
    c.aspect = ratio
    const short = innerHeight > 550 && innerHeight < 760 && ratio >= 0.9
    const halfHeight = Math.max(2.17, h * 1.64 + 0.98, (length * 0.6 + 0.12) / ratio) * (short ? 1.095 : 1)
    c.fov = (2 * Math.atan(halfHeight / d) * 180) / Math.PI
    const focus = h - (short ? 0.285 : 0.16)
    c.lookAt(0, focus, 0)
    c.updateProjectionMatrix()
    this.motor.begin()
    this.motor.car(
      fleet[choice],
      finishes[paint],
      { x: 0, z: 0, yaw: Math.PI, steering: 0.22 },
      true,
      dt,
      false,
      0.001,
      [0, 0],
    )
    this.studio.draw(gl, c, focus, t, choice, paint, small)
  }
}
