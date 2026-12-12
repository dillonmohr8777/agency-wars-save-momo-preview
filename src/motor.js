import * as T from '../vendor/three.js'
import { clamp } from './city.js'
import { bloomTexture } from './harbor.js'

import { fleet, finishes } from './fleet.js'
export { fleet, finishes }
export const traffic = ['sedan', 'muscle', 'pickup', 'utility', 'sedan', 'clubsport', 'van']
const carbon = new T.MeshStandardMaterial({ color: 0x171b21, metalness: 0.51, roughness: 0.34 })
const silver = new T.MeshStandardMaterial({ color: 0xb5c5d1, metalness: 0.87, roughness: 0.17 })
const black = new T.MeshStandardMaterial({ color: 0x06080c, metalness: 0.14, roughness: 0.67 })
const white = new T.MeshBasicMaterial({ color: 0xffedd8 })
const red = new T.MeshBasicMaterial({ color: 0xe81224 })
const ax = new T.Vector3(1, 0, 0)
const kit = new Map()
const shadowMap = (() => {
  const c = document.createElement('canvas')
  c.width = 192
  c.height = 384
  const ctx = c.getContext('2d')
  ctx.filter = 'blur(10px)'
  ctx.fillStyle = 'black'
  ctx.beginPath()
  ctx.roundRect(22, 25, 148, 334, 46)
  ctx.fill()
  ctx.filter = 'blur(3px)'
  ctx.fillStyle = 'rgba(0,0,0,.76)'
  ctx.fillRect(36, 42, 120, 298)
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
      bar(carbon, side * 0.979, 0.197, 0.014, 0.056, 0.064, 2.16)
      bar(silver, side * 1.007, 0.212, 0.014, 0.012, 0.014, 2.12)
      bar(black, side * 0.506, 0.192, 2.139, 0.81, 0.048, 0.148, 0, side * 0.212)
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
      utility: [0.824, -2.401, 0.79, 1.038],
      sedan: [0.523, -2.472, 0.617, 0.871],
      van: [0.55, -2.635, 0.79, 0.859],
      pickup: [0.927, -2.602, 0.79, 1.035],
    }[model]
    bar(black, 0, height, z + 0.049, 0.44, 0.184, 0.132)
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
      if (tall) {
        const depth = { utility: -2.246, van: -2.567, pickup: -2.6 }[model]
        bar(black, span * side, c, depth + 0.048, 0.108, 0.352, 0.154, 0, -side * 0.32)
        bar(red, span * side, c, depth - 0.033, 0.072, 0.298, 0.027, 0, -side * 0.32)
        bar(white, span * side, c - 0.085, depth - 0.047, 0.072, 0.022, 0.009, 0, -side * 0.32)
      } else {
        const z0 = { clubsport: -2.122, muscle: -2.278, sedan: -2.309 }[model]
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
const colorOf = (paint) => new T.Color(paint)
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
    m.roughness = 0.217
    m.metalness = 0.74
    m.envMapIntensity = 1.38
  }
  if (m.name === 'Alloy' || m.name === 'Polished') m.envMapIntensity = 1.6
  if (m.name === 'Amber') m.emissiveIntensity = 0.08
  m.needsUpdate = true
}

function rollingTyres(m, meta) {
  const wheels = { value: new T.Vector3(meta.wheels[0], meta.wheels[1], meta.radius) }
  const motion = { value: new T.Vector2() }
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { wheels, motion })
    shader.vertexShader =
      'uniform vec3 wheels; uniform vec2 motion;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      float front=step(0.,position.z);
      vec3 hub=vec3(sign(position.x)*.82,wheels.z,mix(wheels.y,wheels.x,front));
      vec3 q=position-hub;
      float wheel=step(.55,abs(position.x))*(1.-smoothstep(wheels.z*.79,wheels.z*1.025,length(q.yz)));
      float r=motion.x;
      q.yz=mat2(cos(r),sin(r),-sin(r),cos(r))*q.yz;
      r=motion.y*front;
      q.xz=mat2(cos(r),-sin(r),sin(r),cos(r))*q.xz;
      transformed=mix(position,hub+q,wheel);
   `,
      )
  }
  return motion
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
  const info = shell.children[0].userData
  const length = info.length || 4.54,
    radius = info.radius || 0.394
  const span = info.width || 2.05
  for (const m of [black, carbon, silver])
    if (!m.envMap) {
      m.envMap = env
      m.needsUpdate = true
    }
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
    if (m.name === 'Lacquer') paint.push(m)
    if (!sports) {
      if (info.wheels) shaders.push(rollingTyres(m, info))
      m.envMapIntensity = 0.75
      if (full || ['utility', 'van', 'muscle'].includes(model)) paint.push(m)
    }
  })
  const tail = new T.MeshBasicMaterial({ color: 0xff0823 })
  if (detail || model !== 'vantage') {
    const trim = trimFor(model).clone(true)
    trim.traverse((o) => {
      if (o.material === red) o.material = tail
    })
    suspension.add(trim)
  }
  grade.add(groundMesh(shade, 0, 0, span * 1.36, length * 1.2))
  for (const x of [-1, 1]) {
    if (detail) {
      const light = groundMesh(glow.clone(), x * 0.64, -length * 0.52, 0.92, 1.67)
      haze.push(light)
      grade.add(light)
      const beam = groundMesh(cone.clone(), x * 0.61, length * 0.5 + 2.21, 2.58, 6.45)
      beam.name = 'BeamPool'
      grade.add(beam)
      for (const z of info.wheels || [-1.61, 1.3]) grade.add(groundMesh(shade, x * span * 0.411, z, 0.46, 0.87))
    }
  }
  const beams = grade.children.filter((m) => m.name === 'BeamPool')
  let wheel = 0,
    steer = 0,
    roll = 0,
    pitch = 0,
    lastSpeed = 0,
    prior = null
  root.drive = (p, dt, paintHex, isPlayer, night, angleX = 0, angleZ = 0) => {
    const speed = p.speed || 0
    if (paintHex !== prior) {
      const color = colorOf(paintHex)
      for (const m of paint) {
        if (sports) m.color.copy(color)
        else if (isPlayer && model !== 'van')
          m.color
            .copy(color)
            .lerp(new T.Color(0xffffff), model === 'utility' || model === 'muscle' ? 0.19 : 0.47)
        else if (!isPlayer && model === 'utility') m.color.copy(color).lerp(new T.Color(0xffffff), 0.34)
        else m.color.setHex(0xffffff)
      }
      prior = paintHex
    }
    const r = Math.min(1, dt * 11)
    const accel = clamp((speed - lastSpeed) / Math.max(0.01, dt), -22, 16)
    lastSpeed = speed
    const brake = isPlayer && (p.braking || accel < -8 || p.drift)
    wheel = (wheel + (speed * dt) / radius) % (Math.PI * 2)
    steer += ((p.steering || 0) * -0.44 - steer) * r
    pitch += (clamp(-accel * 0.0022, -0.045, 0.046) - pitch) * r
    roll += (steer * clamp(speed * 0.009, -0.115, 0.115) - roll) * r
    for (const n of moving) n.rotation.x = wheel
    for (const n of axles) n.rotation.y = steer
    for (const q of shaders) q.value.set(wheel, steer)
    grade.rotation.set(angleX, 0, angleZ)
    suspension.rotation.set(pitch, 0, roll)
    for (const l of lamps) l.emissiveIntensity = brake ? 4.4 : 1.48
    tail.color.setHex(brake ? 0xff7349 : 0xff0b24)
    for (const h of haze) h.material.opacity = brake ? 0.96 : night ? 0.33 : 0.07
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
      car = createVehicle(this.models.get(model).value, model, this.env, player)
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
  constructor(models, env) {
    const c = (this.camera = new T.PerspectiveCamera(34, 1, 0.07, 100))
    const sc = (this.scene = new T.Scene())
    sc.background = new T.Color(0x0d1821)
    sc.fog = new T.FogExp2(0x0c171e, 0.061)
    const pad = new T.Mesh(
      new T.PlaneGeometry(80, 80),
      new T.MeshStandardMaterial({
        color: 0x35424d,
        envMap: env,
        envMapIntensity: 0.24,
        roughness: 0.56,
        metalness: 0.36,
      }),
    )
    pad.receiveShadow = true
    pad.rotation.x = -Math.PI / 2
    sc.add(pad)
    const spot = new T.Mesh(
      new T.CircleGeometry(3.84, 96),
      new T.MeshStandardMaterial({
        color: 0x516477,
        envMap: env,
        envMapIntensity: 0.29,
        roughness: 0.36,
        metalness: 0.31,
      }),
    )
    spot.rotation.x = -Math.PI / 2
    spot.position.y = 0.003
    spot.receiveShadow = true
    sc.add(spot)
    for (const [r, w, col] of [
      [3.53, 0.012, 0xbdebf3],
      [3.81, 0.045, 0x292f39],
      [3.78, 0.013, 0xffbd69],
    ]) {
      const ring = new T.Mesh(new T.RingGeometry(r, r + w, 128), new T.MeshBasicMaterial({ color: col }))
      ring.rotation.x = -Math.PI / 2
      ring.position.y = 0.006
      sc.add(ring)
    }
    const wall = new T.Mesh(
      new T.CylinderGeometry(12.7, 12.7, 12, 96, 1, true),
      new T.MeshStandardMaterial({ color: 0x344953, roughness: 0.4, metalness: 0.55, side: T.BackSide }),
    )
    wall.position.y = 5
    sc.add(wall)
    const rails = new T.InstancedMesh(
        new T.BoxGeometry(0.071, 7, 0.04),
        new T.MeshBasicMaterial({ color: 0x62929e }),
        32,
      ),
      o = new T.Object3D()
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2
      o.position.set(Math.sin(a) * 12.5, 3.84, Math.cos(a) * 12.5)
      o.rotation.y = a
      o.updateMatrix()
      rails.setMatrixAt(i, o.matrix)
    }
    sc.add(rails)
    const lamp = new T.MeshBasicMaterial({ color: 0xcfe6fb })
    for (const y of [0.34, 0.54, 4.1]) {
      const strip = new T.Mesh(new T.CylinderGeometry(12.4, 12.4, y < 1 ? 0.024 : 0.107, 96, 1, true), lamp)
      strip.material.side = T.DoubleSide
      strip.position.y = y
      sc.add(strip)
    }
    const key = new T.DirectionalLight(0xfff1d8, 2.7)
    key.position.set(4, 8, -2)
    key.castShadow = true
    key.shadow.mapSize.setScalar(1024)
    Object.assign(key.shadow.camera, { left: -4, right: 4, bottom: -4, top: 4, near: 0.2, far: 21 })
    key.shadow.camera.updateProjectionMatrix()
    key.shadow.normalBias = 0.012
    key.shadow.bias = -0.00018
    const rim = new T.DirectionalLight(0x9ee4ff, 2.3)
    rim.position.set(-6, 3, 6)
    sc.add(key, rim, new T.HemisphereLight(0xe5f7ff, 0x777581, 1.14))
    this.motor = new Fleet(sc, models, env)
  }
  draw(gl, choice, paint, t, dt) {
    const c = this.camera,
      ratio = innerWidth / innerHeight
    const narrow = ratio < 0.9
    const length = choice === 4 || choice === 6 ? 1.14 : 1
    const d = length * (narrow ? 9.48 : 7.47)
    const h = choice === 6 ? 1.16 : [3, 4].includes(choice) ? 0.91 : 0.65
    c.position.set(d * Math.sin(t), h + d * 0.232, -d * Math.cos(t))
    c.aspect = ratio
    c.fov = Math.max(
      34,
      (2 * Math.atan((2.75 + 0.43 * Math.abs(Math.sin(t))) / ((ratio * d) / length)) * 180) / Math.PI,
    )
    c.lookAt(0, h - (narrow ? 0.28 : 0.27), 0)
    c.updateProjectionMatrix()
    this.motor.begin()
    this.motor.car(
      fleet[choice],
      finishes[paint],
      { x: 0, z: 0, yaw: Math.PI, steering: 0.38 },
      true,
      dt,
      false,
      0.012,
      [0, 0],
    )
    gl.render(this.scene, c)
  }
}
