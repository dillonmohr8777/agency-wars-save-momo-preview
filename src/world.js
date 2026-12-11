import { Harbor, twilight, motes, bloomTexture } from './harbor.js'
import * as T from '../vendor/three.js'
import { Blocks, makeLab } from './blocks.js'
import { dir, isBattle, hurdles, cards } from './game.js'
import { dist, angle, nearby, clamp, S, districtOf } from './city.js'

const gold = 0xffbe28,
  blue = 0x2ce2ff,
  red = 0xff4a39,
  ink = 0x14233c
const rigs = [
  'team-dillon',
  'team-mac',
  'team-sean',
  'momo',
  'rival-influencer',
  'rival-growth-hacker',
  'rival-lanyard-bro',
  'rival-circle-back',
  'rival-deck-consultant',
  'rival-crownline-boss',
]
const loader = new T.GLTFLoader(),
  library = new Map()
function asset(id) {
  if (!library.has(id)) {
    const path = id < 10 ? 'characters/' + rigs[id] : 'agency/' + (id === 10 ? 'sedan' : 'van')
    const request = loader.loadAsync('./assets/' + path + '.glb').catch((e) => {
      library.delete(id)
      throw e
    })
    library.set(id, request)
  }
  return library.get(id)
}
const cube = new T.BoxGeometry(),
  ball = new T.SphereGeometry(0.5, 16, 10),
  flat = new T.CircleGeometry(1, 36),
  wheel = new T.RingGeometry(0.89, 1, 48)
const tints = new Map()
function pigment(hex, alpha = 1) {
  const key = hex + '-' + alpha
  if (!tints.has(key))
    tints.set(
      key,
      new T.MeshBasicMaterial({
        color: hex,
        transparent: alpha < 1,
        opacity: alpha,
        side: T.DoubleSide,
        depthWrite: alpha === 1,
      }),
    )
  return tints.get(key)
}
function place(obj, p, y = 0, yaw = p.yaw || 0) {
  obj.position.set(p.x, y, p.z)
  obj.rotation.y = Math.PI - yaw
  return obj
}
function dot(parent, g, mat, x, y, z, w, h, d) {
  const o = new T.Mesh(g, mat)
  o.position.set(x, y, z)
  o.scale.set(w, h, d)
  parent.add(o)
  return o
}
function actor(id) {
  const g = library.get(id).value
  const body = T.clone(g.scene),
    root = new T.Group()
  root.add(body)
  const mix = new T.AnimationMixer(body),
    actions = {}
  body.traverse((node) => {
    if (node.isMesh) {
      node.visible = !node.name.endsWith('LOD1')
      node.frustumCulled = false
      node.material = node.material.clone()
      if (id >= 3) {
        node.material.roughness = 0.79
        node.material.metalness = 0.05
      }
    }
  })
  for (const clip of g.animations) actions[clip.name] = mix.clipAction(clip)
  if (id < 3)
    for (const clip of library.get(4).value.animations) {
      if (!actions[clip.name]) {
        // The rival and founder armatures use different translation units. Share rotations only.
        const motion = clip.clone()
        motion.tracks = motion.tracks.filter((t) => t.name.endsWith('.quaternion'))
        actions[clip.name] = mix.clipAction(motion)
      }
    }
  let prev,
    priorTime = 0
  return {
    root,
    body,
    id,
    show(p, dt, motion, speed = 1, lift = 0, tint = 0, scale = 1, elapsed = 0) {
      place(root, p, lift)
      const a = actions[motion] || actions.Idle
      if (a !== prev || (elapsed < priorTime && ['Punch', 'Heavy', 'Hype'].includes(motion))) {
        prev?.fadeOut(0.1)
        a.reset().fadeIn(0.08).play()
        prev = a
      }
      priorTime = elapsed
      a.timeScale = speed
      mix.update(dt)
      root.scale.setScalar(scale)
      body.traverse((o) => {
        if (o.isMesh) o.material.emissive.setHex(tint)
      })
    },
  }
}
const cars = new Map()
function carModel(id, color) {
  const key = id + '-' + color
  if (!cars.has(key)) {
    const g = library.get(id).value.scene
    g.updateMatrixWorld(true)
    const geos = []
    g.traverse((m) => {
      if (!m.isMesh) return
      const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
      geo.applyMatrix4(m.matrixWorld)
      const c = /paint|van_body/i.test(m.material.name) ? new T.Color(color) : m.material.color.clone()
      if (/head/i.test(m.material.name)) c.setHex(0xffeaa9)
      if (/tail/i.test(m.material.name)) c.setHex(0xff3221)
      const rgb = []
      for (let i = 0; i < geo.attributes.position.count; i++) rgb.push(c.r, c.g, c.b)
      for (const key of Object.keys(geo.attributes))
        if (!['position', 'normal'].includes(key)) geo.deleteAttribute(key)
      geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
      geos.push(geo)
    })
    const geo = T.mergeGeometries(geos)
    geos.forEach((g) => g.dispose())
    const car = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.15 }),
    )
    car.castShadow = true
    cars.set(key, car)
  }
  return cars.get(key)
}
export class World {
  constructor(canvas) {
    this.gl = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    })
    this.scene = new T.Scene()
    this.camera = new T.PerspectiveCamera(60, 1, 0.075, 455)
    this.town = new T.Group()
    this.scene.add(this.town)
    this.light = new T.HemisphereLight(0xfff6f1, 0xd2c3cd, 1.91)
    this.sun = new T.DirectionalLight(0xffdfb5, 2.4)
    this.sun.position.set(5, 7, 3)
    this.sky = twilight()
    this.dust = motes(151, 1320, 17)
    this.scene.add(this.dust)
    this.poolLight = new T.Mesh(
      new T.PlaneGeometry(6, 6),
      new T.MeshBasicMaterial({
        map: bloomTexture(),
        color: 0x79deff,
        transparent: true,
        depthWrite: false,
        opacity: 0.38,
        blending: T.AdditiveBlending,
      }),
    )
    this.poolLight.rotation.x = -Math.PI / 2
    this.scene.add(this.poolLight)
    this.footShadow = new T.Mesh(
      new T.PlaneGeometry(1.63, 3.32),
      new T.MeshBasicMaterial({
        map: bloomTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.91,
        color: 0x03101c,
      }),
    )
    this.footShadow.rotation.x = -Math.PI / 2
    this.footShadow.rotation.z = 0.55
    this.scene.add(this.footShadow)
    this.scene.add(this.light, this.sun, this.sky)
    this.blocks = new Blocks(this.town)
    this.people = []
    this.props = []
    this.transit = []
    this.vfx = []
    this.labels = []
  }
  size(small) {
    this.small = small
    const w = innerWidth,
      h = innerHeight
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    const ratio = Math.min(devicePixelRatio, (small ? 1000 : 1650) / Math.max(w, h), 1.75)
    this.gl.setPixelRatio(ratio)
    this.gl.setSize(w, h, false)
  }
  async showcase() {
    if (!this.harbor) {
      await Promise.all(
        [0, 1, 2, 3, 4].map(async (id) => {
          const a = asset(id)
          a.value = await a
        }),
      )
      if (!this.harbor) this.harbor = new Harbor([actor(0), actor(1), actor(2)], actor(3))
    }
    return this.harbor
  }
  async load(s, current = () => true) {
    const ids = new Set([0, 1, 2, 3, 4, 10])
    if (s.k === 'L') ids.add(11)
    if (s.job.id === 44) {
      ids.add(0)
      ids.add(1)
      ids.add(2)
    }
    if (s.roam || isBattle(s.k)) for (let i = 5; i < 10; i++) ids.add(i)
    await Promise.all(
      [...ids].map(async (i) => {
        const a = asset(i)
        a.value = await a
      }),
    )
    if (!current()) return
    if (this.lab) {
      this.scene.remove(this.lab)
      this.lab.children.forEach((m) => {
        m.geometry.dispose()
        m.material.dispose()
      })
      this.lab = null
    }
    this.town.visible = !s.walls
    if (s.walls) {
      this.lab = makeLab(s)
      this.scene.add(this.lab)
    }
    this.people.forEach((a) => {
      this.scene.remove(a.root)
      a.body.traverse((o) => {
        if (o.isMesh) o.material.dispose()
      })
    })
    this.people = []
    this.vfx = []
    this.s = s
    this.effects()
  }
  effects() {
    const s = this.s,
      night = s.night
    this.sky.material.uniforms.noon.value = night ? 0 : 1
    this.scene.fog = new T.FogExp2(night ? 0x255974 : 0x88b6bc, this.small ? 0.0158 : 0.012)
    this.light.intensity = night ? 1.55 : 1.9
    this.sun.intensity = night ? 1.95 : 2.35
    this.sun.color.setHex(night ? 0x99ccff : 0xffdfbc)
  }
  effect(event) {
    if (['hit', 'ko', 'gate', 'hurt', 'crash', 'block', 'super', 'spark'].includes(event.type)) {
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * Math.PI * 2
        this.vfx.push({
          x: event.x,
          z: event.z,
          y: 1,
          l: 0.36 + Math.random() * 0.25,
          vx: Math.sin(a) * 4,
          vy: Math.random() * 6,
          vz: Math.cos(a) * 4,
          color: event.type === 'hurt' ? red : event.type === 'block' ? blue : gold,
        })
      }
    }
  }
  human(id, p, dt, motion = 'Idle', speed = 1, y = 0, tint = 0, size = 1, elapsed = 0) {
    let a = this.people.find((a) => a.id === id && !a.used)
    if (!a) {
      a = actor(id)
      this.people.push(a)
      this.scene.add(a.root)
    }
    a.used = true
    a.root.visible = true
    a.show(p, dt, motion, speed, y + 0.16, tint, size, elapsed)
    return a.root
  }
  vehicle(p, color, id = 10) {
    let a = this.transit[this.cars++],
      car = carModel(id, color)
    if (!a) {
      a = car.clone()
      this.scene.add(a)
      this.transit.push(a)
    }
    a.visible = true
    a.material = car.material
    a.geometry = car.geometry
    place(a, p, 0.045)
    this.disc(p, 1.55, 0x071326, 0.49, 0.073)
    return a
  }
  prop(geometry, material, x, y, z, w, h, d) {
    let m = this.props[this.count++]
    if (!m) {
      m = new T.Mesh(geometry, material)
      this.props.push(m)
      this.scene.add(m)
    }
    m.visible = true
    m.geometry = geometry
    m.material = material
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    m.rotation.set(0, 0, 0)
    return m
  }
  box(x, y, z, w, h, d, c, alpha = 1) {
    return this.prop(cube, pigment(c, alpha), x, y, z, w, h, d)
  }
  disc(q, r, c, alpha = 1, y = 0.18, edge = false) {
    const m = this.prop(edge ? wheel : flat, pigment(c, alpha), q.x, y, q.z, r, r, 1)
    m.rotation.x = -Math.PI / 2
    return m
  }
  marker(q, r, color, s) {
    this.disc(q, r, color, 0.22, 0.202)
    this.disc(q, r, color, 0.9, 0.216, true)
    this.disc(q, r * (0.72 + 0.15 * Math.sin(s.t * 4)), color, 0.55, 0.22, true)
    const y = (s.car ? 4.65 : 2.65) + 0.19 * Math.sin(s.t * 3)
    const m = this.box(q.x, y, q.z, 0.72, 0.72, 0.2, color)
    m.rotation.y = -s.view
    m.rotation.z = Math.PI / 4
    if (s.car) {
      this.box(q.x, 4, q.z, 0.24, 8, 0.24, color, 0.41)
      this.disc(q, 3.4, color, 0.84, 0.21, true)
    }
  }
  label(p, y, text, color = '#ffdf98', hp) {
    const v = new T.Vector3(p.x, y, p.z).project(this.camera)
    if (v.z > 1 || v.z < 0 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return
    this.labels.push({ x: (v.x * 0.5 + 0.5) * innerWidth, y: (0.5 - v.y * 0.5) * innerHeight, text, color, hp })
  }
  draw(s, dt, options) {
    this.labels = []
    this.count = 0
    this.cars = 0
    this.people.forEach((a) => {
      a.used = false
      a.root.visible = false
    })
    const { p, k } = s,
      battle = isBattle(k) || s.roamMode === 'fight'
    const narrow = innerWidth < 700 || innerWidth / innerHeight < 1
    if (!s.walls) this.blocks.update(p, s.night, this.small, s.roam ? districtOf(p) : s.zone)
    const [a, b] = dir(s.view)
    let back = s.walls ? 6.8 : s.car ? 8.5 : battle ? 6.55 : 3.88
    let elevation = s.walls ? 16 : s.car ? 4.75 : battle ? 5.82 : 2.2,
      look = s.walls ? 0 : s.car ? 4.6 : battle ? 1.46 : 1.34
    if (narrow) {
      back *= 1.2
      elevation *= 1.14
    }
    if (options.high && !s.walls) {
      elevation += 3
      back += 1
    }
    if (!s.walls) {
      while (back > 1.6) {
        const x = p.x - a * back,
          z = p.z - b * back
        if (Math.abs(x - nearby(x)) < 11.08 || Math.abs(z - nearby(z)) < 11.08) break
        back -= 0.28
      }
    }
    const shake = options.still ? 0 : s.impact
    const camera = this.camera
    camera.position.set(p.x - a * back + shake * (Math.random() - 0.5), elevation, p.z - b * back)
    camera.lookAt(p.x + a * look, s.walls ? 0 : s.car ? 0.72 : battle ? 0.6 : 1.18, p.z + b * look)
    let fov = (s.car ? 66 : battle || s.walls ? 60 : 55) + (narrow ? 8 : 0) + (p.nitro ? 6 : 0)
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    camera.updateMatrixWorld()
    this.sky.position.copy(camera.position)
    this.sky.material.uniforms.time.value = s.t
    this.dust.position.set(p.x, 0, p.z)
    this.dust.material.uniforms.time.value = s.t
    this.poolLight.position.set(p.x, 0.167, p.z)
    this.poolLight.visible = s.night && !s.car
    this.footShadow.visible = !s.car
    if (s.car) {
      const m = this.vehicle(p, [0xff4729, 0x02a6e6, 0xffb531, 0x06c893][s.save.ride], s.k === 'L' ? 11 : 10)
      if (p.drift) m.rotation.y += angle(p.yaw - s.view) * 0.43
      if (s.k !== 'L') {
        for (const x of [-0.61, 0.61])
          this.box(
            p.x - 2.22 * a + x * b,
            0.69,
            p.z - 2.22 * b - x * a,
            0.5,
            0.18,
            0.065,
            0xff593a,
          ).rotation.y = -p.yaw
        this.box(p.x - 2.235 * a, 0.54, p.z - 2.235 * b, 0.42, 0.2, 0.07, 0xffefc6).rotation.y = -p.yaw
        this.box(p.x - 2.18 * a, 0.32, p.z - 2.18 * b, 1.84, 0.095, 0.18, 0x17263b).rotation.y = -p.yaw
      }
      if (p.nitro)
        for (const side of [-0.65, 0.65])
          this.box(p.x - 2.7 * a + side * b, 0.49, p.z - 2.7 * b - side * a, 0.18, 0.23, 1.4, blue).rotation.y =
            -p.yaw
    } else {
      let motion =
        p.attack > 0
          ? 'Punch'
          : p.block
            ? 'Block'
            : p.hurt > 0
              ? 'Hit'
              : p.speed > 0.1
                ? 'Walk'
                : battle
                  ? 'Fight_Idle'
                  : 'Idle'
      if (s.hero === 3 && p.flash > 0) motion = 'Ability'
      const speed = p.attack > 0 ? 1.8 : p.speed > 0.1 ? Math.min(2.2, p.speed * 0.35) : 1
      const root = this.human(
        s.hero,
        p,
        dt,
        motion,
        speed,
        p.y,
        p.hurt > 0 ? 0x8b241c : 0,
        s.walls ? 1.4 : 1,
        p.duration - p.attack,
      )
      root.rotation.z = p.dodge > 0 ? Math.sin(p.dodge * 10) * 0.64 : 0
      const ground = s.walls
        ? 0.018
        : Math.abs(p.x - nearby(p.x)) > 7.5 && Math.abs(p.z - nearby(p.z)) > 7.5
          ? 0.145
          : -0.017
      root.position.y = ground + p.y + 0.018
      this.footShadow.position.set(p.x - 0.13, ground + 0.023, p.z - 0.19)
      if (battle || s.walls) this.disc(p, 0.65, blue, 0.75, ground + 0.048, true)
      if (p.flash > 0) this.disc(p, (1 - p.flash / 0.45) * 7, blue, 0.82, 0.24, true)
      if (p.block) this.disc(p, 1.35, blue, 0.85, 0.27, true)
      if (p.attack > 0) {
        const m = this.disc(
          p,
          (p.special ? 6 : 2.15) * (1 - (p.attack / p.duration) * 0.76),
          p.special ? gold : 0xfaf8d1,
          0.74,
          0.92,
          true,
        )
        m.rotation.x -= 0.1
      }
    }
    if (
      !s.walls &&
      !s.car &&
      s.hero !== 3 &&
      (s.job.id < 12 || s.job.id === 44 || s.roam || (s.job.id === 43 && s.step > 6))
    ) {
      const q =
        k === 'C' && s.job.id === 1
          ? { ...s.target, yaw: Math.PI }
          : { x: p.x + 1.15 * b - 0.62 * a, z: p.z - 1.15 * a - 0.62 * b, yaw: p.yaw }
      this.human(
        3,
        q,
        dt,
        p.speed > 0.2 && k !== 'C' ? 'Walk' : 'Happy',
        1.45,
        0.04 + Math.sin(s.t * 4) * 0.045,
      )
      this.disc(q, 0.52, ink, 0.5)
      if (k === 'C') this.label(q, 3.57, 'MOMO')
    }
    if (k === 'C' && s.job.id === 44) {
      for (let j = 0; j < 75; j++) {
        const q = this.box(
          s.target.x + Math.sin(j * 34.3) * 7,
          11 - ((j * 6.2 + s.t * 2.4) % 10.8),
          s.target.z + Math.cos(j * 14.1) * 4,
          0.085,
          0.19,
          0.06,
          [blue, red, gold][j % 3],
        )
        q.rotation.z = j + s.t * 4
      }
      for (let i = 0; i < 3; i++)
        if (i !== s.hero)
          this.human(i, { x: s.target.x + (i - 1) * 2, z: s.target.z - 1, yaw: Math.PI }, dt, 'Greet')
    }
    for (const q of s.cars)
      if (dist(p, q) > 3) this.vehicle(q, [0x7993a8, 0x163459, 0xdfac40, 0xcddce1, 0xa74a44][q.id % 5])
    if (!s.car) for (const q of s.parked || []) this.vehicle(q, 0xff4729)
    if (!s.walls && !battle) {
      const a = nearby(p.x),
        b = nearby(p.z)
      for (let j = 0; j < (this.small ? 2 : 5); j++) {
        const along = ((s.t * 1.35 + j * 27 + 300) % 132) - 66,
          side = j % 2 ? 1 : -1
        const q =
          j < 3
            ? { x: a + side * 9.1, z: b + along, yaw: Math.PI }
            : { x: a + along, z: b + side * 9.1, yaw: Math.PI / 2 }
        if (dist(p, q) > 40 || dist(p, q) < 2.3 || Math.abs(along) < 8) continue
        this.human(4, q, dt, 'Walk', 0.86, 0.01, [0, 0x092028, 0x231019, 0x001222, 0x102204][j], 0.94)
        this.disc(q, 0.53, ink, 0.5, 0.17)
      }
    }
    if (s.rival && dist(p, s.rival) > 3) {
      this.vehicle(s.rival, 0xffbe2c)
      this.label(s.rival, 2.5, k === 'T' ? 'COURIER' : 'PACE')
    }
    for (const q of s.rivals) {
      this.vehicle(q, 0x29354d)
      this.box(q.x, 1.59, q.z, 1, 0.12, 0.29, red).rotation.y = -q.yaw
    }
    if (s.hazard) {
      const c = s.hazard.at - s.t < 0.38 ? gold : red
      for (const q of s.hazard.shapes) {
        if (q.r) {
          this.disc(q, q.r, c, 0.4, 0.238)
          this.disc(q, q.r, c, 0.94, 0.247, true)
        } else this.box(q.x, 0.208, q.z, q.w, 0.04, q.d, c, 0.52)
      }
    }
    for (const f of s.foes) {
      if (f.died < 0) continue
      const scale = f.chief ? 1.42 : 1
      this.human(
        4 + f.style,
        f,
        dt,
        f.hp <= 0
          ? 'KO'
          : f.hit > 0
            ? 'Hit'
            : f.wind > 0
              ? 'Taunt'
              : f.rest > 0
                ? 'Punch'
                : f.moving
                  ? 'Walk'
                  : 'Fight_Idle',
        1.4,
        0,
        f.hit > 0 ? 0x893210 : 0,
        scale,
      )
      this.disc(f, 0.62 * scale, ink, 0.54)
      if (f.hp > 0) {
        this.label(f, 2.31 * scale, f.chief ? s.boss : '', '#ff664c', f.hp / f.max)
        if (f.wind > 0) {
          this.disc(f, f.radius, red, 0.22, 0.22)
          this.disc(f, (f.radius * f.wind) / f.total, red, 0.94, 0.26, true)
          this.label(f, 2.88 * scale, '!', '#ff733f')
        }
      }
    }
    if (s.pickup) {
      const q = s.pickup
      this.box(q.x, 0.87, q.z, 0.46, 0.65, 0.46, 0xffefc5)
      this.box(q.x, 0.87, q.z, 0.48, 0.23, 0.48, 0xe63a23)
      this.disc(q, 0.8, 0x36efb3, 0.93, 0.23, true)
      this.label(q, 1.55, '+', '#6bffb0')
    }
    if (k === 'H' || k === 'K') {
      const q = s.zoneCenter
      this.disc(q, 4.7, k === 'H' ? blue : gold, 0.18, 0.19)
      this.disc(q, 4.7, k === 'H' ? blue : gold, 0.8, 0.21, true)
      if (k === 'H') {
        this.box(q.x, 0.8, q.z, 0.48, 1.6, 0.48, blue)
        this.label(q, 2.3, '88.8', '#59dbff', s.node / 100)
      }
    }
    if (s.walls) {
      for (const q of s.drones) {
        const c = q.disabled > 0 ? 0x647599 : red
        this.prop(ball, pigment(c), q.x, 1.18, q.z, 1.2, 1.2, 1.2)
        this.box(q.x, 1.18, q.z, 2.3, 0.23, 0.47, ink)
        this.disc(q, 2.85, c, 0.16, 0.3)
        this.disc(q, 2.85, c, 0.8, 0.31, true)
      }
      if (k === 'U')
        for (const q of s.pads.slice(1, s.idx + 2))
          this.human(3, q, dt, 'Bounce', 1, 0.1, q === s.target ? 0x774320 : 0x075590, 1.48)
    } else {
      if (!battle)
        for (const [i, q] of cards.entries()) {
          if (dist(p, q) > 60 || s.save.cards.includes(i)) continue
          const m = this.box(q.x, 1.06 + 0.18 * Math.sin(s.t * 3), q.z, 0.76, 0.46, 0.07, gold)
          m.rotation.y = s.t * 2
          this.disc(q, 0.53, gold, 0.72, 0.2, true)
        }
      if (s.roam)
        for (const q of s.eventsAt)
          if (dist(p, q) < 92) {
            this.disc(q, 7, red, 0.27, 0.21)
            this.label(q, 3.5, 'TURF', '#ff6f54')
          }
    }
    for (const h of hurdles(s)) {
      for (let j = -4; j <= 4; j++)
        this.box(
          h.x + (h.axis === 'z' ? j : 0),
          0.49,
          h.z + (h.axis === 'x' ? j : 0),
          h.axis === 'z' ? 1 : 0.12,
          0.42,
          h.axis === 'x' ? 1 : 0.12,
          j % 2 ? red : 0xffebc9,
        )
    }
    if (s.target) this.marker(s.target, s.car ? 8 : s.walls ? 1.84 : k === 'F' ? 3 : 1.65, gold, s)
    for (const q of this.vfx) {
      q.x += dt * q.vx
      q.z += dt * q.vz
      q.y += dt * q.vy
      q.vy -= 18 * dt
      q.l -= dt
      this.box(q.x, q.y, q.z, 0.1, 0.25, 0.11, q.color).rotation.z = q.l * 19
    }
    this.vfx = this.vfx.filter((q) => q.l > 0)
    for (let i = this.count; i < this.props.length; i++) this.props[i].visible = false
    for (let i = this.cars; i < this.transit.length; i++) this.transit[i].visible = false
    this.gl.render(this.scene, camera)
  }
}
