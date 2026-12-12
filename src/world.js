import { Weather } from './weather.js'
import { Fleet, Showroom, fleet, finishes, traffic, createVehicle } from './motor.js'
import { lighting, sun, time, rain } from './surfaces.js'
import { createMomo } from './momo.js'
import { Philly, streetLife } from './philadelphia.js'
import { Highlands } from './highlands.js'
import { solidAt, roadPoint, town, nearestPlace, elevation } from './region.js'
import { Film } from './film.js'
import { ventTrail, ridePath } from './navigation.js'
import { Venue, venueArt } from './venues.js'
import { founderMotion } from './movement.js'
import { Harbor, twilight, motes, bloomTexture } from './harbor.js'
import * as T from '../vendor/three.js'
import { Blocks, makeLab, loadBrick } from './blocks.js'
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
    const path =
      typeof id === 'string'
        ? 'agency/' + id
        : id < 10
          ? 'characters/' + rigs[id]
          : 'agency/' + (id === 10 ? 'sedan' : 'van')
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
  if (id === 3) return createMomo()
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
      node.castShadow = true
      node.receiveShadow = true
      node.material = node.material.clone()
      if (id === 0 && node.material.map && node.material.map.anisotropy !== 8) {
        node.material.map.anisotropy = 8
        node.material.map.needsUpdate = true
      }
      if (id >= 3) {
        node.material.roughness = 0.79
        node.material.metalness = 0.05
      }
    }
  })
  for (const clip of g.animations) actions[clip.name] = mix.clipAction(clip)
  const motionRig = id < 3 ? founderMotion(root, body) : null
  let prev,
    priorTime = 0
  return {
    root,
    body,
    id,
    show(p, dt, motion, speed = 1, lift = 0, tint = 0, scale = 1, elapsed = NaN) {
      motionRig?.restore()
      place(root, p, lift)
      const a = actions[motion] || actions.Idle
      if (a !== prev || (!motionRig && elapsed < priorTime && ['Punch', 'Heavy', 'Hype'].includes(motion))) {
        prev?.fadeOut(0.1)
        a.reset().fadeIn(0.08).play()
        prev = a
      }
      priorTime = elapsed
      a.timeScale = speed
      mix.update(dt)
      root.scale.setScalar(scale)
      motionRig?.update(motion, dt, elapsed, speed)
      body.traverse((o) => {
        if (o.isMesh) o.material.emissive.setHex(tint)
      })
    },
  }
}
export class World {
  constructor(canvas) {
    this.gl = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    })
    this.gl.shadowMap.enabled = true
    this.gl.shadowMap.type = T.PCFShadowMap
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
    this.scene.add(this.light, this.sun, this.sky, this.sun.target)
    const lightCam = this.sun.shadow.camera
    Object.assign(lightCam, { left: -24, right: 24, bottom: -24, top: 24, near: 0.3, far: 122 })
    lightCam.updateProjectionMatrix()
    this.sun.shadow.mapSize.set(1536, 1536)
    this.sun.shadow.normalBias = 0.025
    this.sun.shadow.bias = -0.00023
    this.blocks = new Blocks(this.town)
    this.people = []
    this.props = []
    this.motor = null
    this.weather = new Weather(this.scene)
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
        [0, 1, 2].map(async (id) => {
          const a = asset(id)
          a.value = await a
        }),
      )
      if (!this.harbor) this.harbor = new Harbor([actor(0), actor(1), actor(2)], actor(3))
    }
    return this.harbor
  }
  async prepareCars() {
    if (!this.studio) {
      const [env] = await Promise.all([
        lighting(),
        ...fleet.map(async (id) => {
          const a = asset(id)
          a.value = await a
        }),
      ])
      this.studio = new Showroom(library, env)
    }
  }
  async prepareFilm() {
    if (this.film) return
    await Promise.all([
      this.showcase(),
      ...[9, 'van'].map(async (id) => {
        const a = asset(id)
        a.value = await a
      }),
    ])
    if (!this.film)
      this.film = new Film(this.harbor, actor, createVehicle(library.get('van').value, 'van', await lighting()))
  }
  async load(s, current = () => true) {
    const ids = new Set([0, 1, 2, 4, ...venueArt(s)])
    const street = !s.ridge && !s.walls
    if (street) for (const m of fleet) ids.add(m)

    if (s.job.id === 44) {
      ids.add(0)
      ids.add(1)
      ids.add(2)
    }
    if (s.roam === true || isBattle(s.k)) for (let i = 5; i < 10; i++) ids.add(i)
    await Promise.all(
      [...ids].map(async (i) => {
        const a = asset(i)
        a.value = await a
      }),
    )
    if (street) {
      this.blocks.art = (await loadBrick()).image
      if (!this.motor) this.motor = new Fleet(this.scene, library, await lighting())
    }
    if (!current()) return
    if (s.metro) {
      if (!this.philly) this.philly = new Philly(await loadBrick())
      await this.philly.arrive(s, s.destination, current)
      if (!current()) return
      s.view = s.p.yaw = Math.atan2(-s.p.x, s.p.z + 35) - 0.11
      s.p.alt = 136
      s.flying = true
      s.climb = 136
      if (s.startDriving) {
        s.view = s.p.yaw = s.lastSafe.yaw
        s.p.alt = 0
        s.flying = false
        s.car = true
        s.parked = []
        s.orbit = -0.57
        s.returnView = 1.9
      }
      this.scene.add(this.philly.group)
    }
    if (s.ridge && !this.hills) {
      this.hills = new Highlands(this.small)
      this.scene.add(this.hills.base)
    }
    if (this.hills) this.hills.base.visible = !!s.ridge
    if (this.philly) this.philly.group.visible = !!s.metro
    if (this.lab) {
      this.scene.remove(this.lab)
      this.lab.children.forEach((m) => {
        m.geometry.dispose()
        m.material.dispose()
      })
      this.lab = null
    }
    this.stage?.dispose()
    this.stage = s.ridge || s.metro ? null : new Venue(s, library)
    if (this.stage) this.scene.add(this.stage.group)
    this.town.visible = !s.walls && !s.ridge && !s.metro && !this.stage?.private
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
    this.night = this.s.night
    const s = this.s,
      night = s.night
    this.camera.far = s.metro ? 1050 : 455
    this.camera.updateProjectionMatrix()
    this.sky.scale.setScalar(s.metro ? 2.8 : 1)
    this.sky.material.uniforms.noon.value = night ? 0 : 1
    this.weather.clear()
    this.scene.fog = new T.FogExp2(night ? 0x255974 : 0x88b6bc, this.small ? 0.0158 : 0.012)
    this.light.intensity = night ? 1.55 : 1.9
    this.sun.intensity = night ? 1.95 : 2.35
    this.sun.color.setHex(night ? 0x99ccff : 0xffdfbc)
    this.sun.castShadow = !s.walls && !night
    this.sun.shadow.mapSize.setScalar(this.small ? 768 : 1536)
    this.sky.material.uniforms.urban.value = s.ridge ? 0 : 1
    this.sun.position.set(5, 7, 3)
    this.sun.target.position.set(0, 0, 0)
    if (s.ridge || s.metro) {
      this.light.intensity = 1.52
      this.sun.intensity = 2.35
      this.light.color.setHex(0xe3f5ff)
      this.light.groundColor.setHex(0xeac59c)
      this.scene.fog = new T.FogExp2(s.metro ? 0xabc2d1 : 0x93c3db, s.metro ? 0.00245 : 0.0056)
      if (s.metro && s.condition === 1) {
        this.scene.fog = new T.FogExp2(0xdba684, 0.0031)
        this.sun.color.setHex(0xffab62)
        this.sun.intensity = 3.7
        this.light.color.setHex(0xb6cee9)
        this.light.groundColor.setHex(0xf9a079)
        this.light.intensity = 1.09
      }
      if (s.metro && s.condition === 2) {
        this.scene.fog = new T.FogExp2(0x12243b, 0.0059)
        this.light.color.setHex(0x7ca4cc)
        this.light.groundColor.setHex(0x554d65)
        this.light.intensity = 0.84
        this.sun.intensity = 0.63
        this.sun.color.setHex(0x93bbff)
      }
    } else {
      this.light.color.setHex(0xfff6f1)
      this.light.groundColor.setHex(0xd2c3cd)
    }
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
  human(id, p, dt, motion = 'Idle', speed = 1, y = 0, tint = 0, size = 1, elapsed = NaN) {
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
  vehicle(p, color, id = 10, height = -0.047) {
    const s = this.s
    const main = p === s.p,
      selected = fleet[s.save.model || 0]
    const model =
      id === 11
        ? 'van'
        : main || s.parked?.includes(p)
          ? selected
          : p === s.rival
            ? 'clubsport'
            : p.kind || traffic[Math.abs(Math.floor(p.id ?? color)) % traffic.length]
    if (main || s.parked?.includes(p)) color = finishes[s.save.ride]
    const a = Math.sin(p.yaw || 0),
      b = -Math.cos(p.yaw || 0)
    const ground = (x, z) => this.philly.ground({ x, z })
    const slope =
      s.metro && main
        ? [
            -Math.atan(
              (ground(p.x + a * 1.32, p.z + b * 1.32) - ground(p.x - a * 1.32, p.z - b * 1.32)) / 2.64,
            ),
            Math.atan((ground(p.x + b * 0.8, p.z - a * 0.8) - ground(p.x - b * 0.8, p.z + a * 0.8)) / 1.6),
          ]
        : [0, 0]
    return this.motor.car(model, color, p, main, this.delta, s.night, height, slope)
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
  metroView(s, dt, options) {
    const city = this.philly,
      p = s.p,
      c = this.camera,
      view = s.view + (s.orbit || 0),
      A = Math.sin(view),
      B = -Math.cos(view)
    city.stream(s)
    const ground = city.ground(p),
      flying = s.flying
    city.horizon.position.set(p.x, ground - 55, p.z)
    const narrow = innerWidth / innerHeight < 0.94
    const velocity = s.car ? clamp(Math.abs(p.speed) / 34, 0, 1) : 0
    const tall = s.car && [3, 4, 6].includes(s.save.model)
    let back = flying
      ? 8
      : s.car
        ? (narrow ? 7.62 : 6.35) +
          velocity * 0.98 +
          (narrow ? Math.abs(Math.sin(s.orbit || 0)) * 3.35 : 0) +
          (tall ? 0.88 : 0)
        : 4.15
    if (!flying)
      while (back > (s.car ? 3.65 : 1) && solidAt(s.tiles, p.x - back * A, p.z - back * B)) back -= 0.32
    const up = flying
        ? 4.85
        : s.car
          ? (narrow ? 2.61 : 2.04) + velocity * 0.71 + (tall ? 0.91 : 0) + (s.polar || 0)
          : 2.13,
      focus = ground + p.alt + p.y
    s.camY = s.camY === undefined ? focus : s.camY + (focus - s.camY) * Math.min(1, dt * 9)
    if (flying) s.camY = Math.max(focus - 1.3, s.camY)
    c.position.set(p.x - back * A, s.camY + up + (options.high ? 2.25 : 0), p.z - back * B)
    c.lookAt(
      p.x + A * (flying ? 12 : 2),
      s.camY + (flying ? -1.63 : s.car ? (narrow ? 1.69 : 1.38) + (tall ? 0.67 : 0) : 1.16),
      p.z + B * (flying ? 12 : 2),
    )
    c.fov = flying ? 67 : s.car ? (narrow ? 63 : 51) + velocity * 9 + (p.nitro ? 5 : 0) : 58
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
    this.sky.position.copy(c.position)
    this.sky.material.uniforms.time.value = s.t
    this.dust.position.set(p.x, ground, p.z)
    this.dust.material.uniforms.time.value = s.t
    this.sun.position.set(p.x - 24, ground + (s.condition === 1 ? 14 : 46), p.z - 26)
    this.sun.target.position.set(p.x, ground, p.z)
    this.footShadow.position.set(p.x, ground + 0.151, p.z)
    this.footShadow.visible = !s.car && !flying
    this.poolLight.visible = false
    if (s.car) {
      this.vehicle(p, [0xff4729, 0x02a6e6, 0xffb531, 0x06c893][s.save.ride], 10, ground + 0.095)
    } else if (flying) {
      this.human(3, p, dt, 'Flight', 1.4, p.alt + ground + 0.07, 0x063950, 1.36)
      this.disc({ x: p.x, z: p.z }, 0.98, blue, 0.78, p.alt + ground + 0.12, true)
      if (p.speed > 0)
        for (let i = 1; i <= 6; i++) {
          const progress = (i + ((s.t * 4) % 1)) * 0.52
          this.box(
            p.x - A * progress,
            p.alt + ground + 0.61,
            p.z - B * progress,
            0.05,
            0.05,
            0.45,
            blue,
            0.6,
          ).rotation.y = -view
        }
    } else {
      this.human(
        s.hero,
        p,
        dt,
        p.y > 0.08 ? 'Jump' : p.speed > 2 ? 'Run' : p.speed > 0.1 ? 'Walk' : 'Idle',
        1.27,
        p.y + ground - 0.028,
      )
      for (const v of s.parked) if (dist(v, p) < 96) this.vehicle(v, 0xf44e36, 10, city.ground(v) + 0.095)
      if (s.hero !== 3)
        this.human(
          3,
          { x: p.x + B * 0.86, z: p.z - A * 0.86, yaw: p.yaw },
          dt,
          p.speed > 0 ? 'Walk' : 'Happy',
          1.4,
          ground + 0.032,
        )
    }
    streetLife(this, s, dt)
    if (s.pin) {
      const h = city.ground(s.pin)
      if (s.run) {
        const next = s.run.gates[s.run.index + 1]
        const a = next ? Math.atan2(next.x - s.pin.x, s.pin.z - next.z) : view
        for (const side of [-1, 1]) {
          const x = s.pin.x + Math.cos(a) * 3.6 * side,
            z = s.pin.z + Math.sin(a) * 3.6 * side
          this.box(x, h + 2.1, z, 0.24, 4.2, 0.24, gold, 0.91)
          this.box(x, h + 4.2, z, 0.56, 0.56, 0.56, 0xfff3ab).rotation.y = s.t
        }
        this.box(s.pin.x, h + 4.3, s.pin.z, 7.3, 0.16, 0.18, gold, 0.83).rotation.y = -a
        this.disc(s.pin, 3.6, gold, 0.48, h + 0.2, true)
        for (const q of s.run.gates.slice(s.run.index + 1, s.run.index + 6)) {
          const y = city.ground(q)
          this.disc(q, 2.1, gold, 0.6, y + 0.25, true)
          this.box(q.x, y + 1.6, q.z, 0.54, 0.54, 0.54, gold, 0.9).rotation.z = 0.785
        }
      } else this.box(s.pin.x, h + 70, s.pin.z, 1, 140, 1, gold, 0.58)
      this.label(s.pin, h + (s.run ? 5 : 15), s.pin.name || 'Waypoint')
    }
    for (let i = this.count; i < this.props.length; i++) this.props[i].visible = false
    this.weather.draw(this, s, ground, options)
    this.gl.render(this.scene, c)
  }
  draw(s, dt, options) {
    this.labels = []
    this.count = 0
    this.motor?.begin()
    this.delta = dt
    time.value = options.still ? 0 : s.t
    if (s.metro && (s.condition ?? -1) !== (options.weather || 0)) {
      s.condition = options.weather || 0
      s.night = s.condition === 2
      this.effects()
    }
    sun.value = s.night ? 0.07 : s.metro ? (s.condition === 1 ? 0.49 : 0.94) : 1
    rain.value = s.night ? 0.82 : 0.36
    if (s.car) {
      if (s.returnView > 0) s.returnView -= dt
      if (!s.dragView && (s.returnView <= 0 || Math.abs(s.p.speed) > 1.1)) {
        s.orbit = (s.orbit || 0) * Math.exp(-dt * 4.8)
        s.polar = (s.polar || 0) * Math.exp(-dt * 4.8)
      }
    } else {
      s.orbit = s.polar = 0
      s.dragView = false
    }
    this.people.forEach((a) => {
      a.used = false
      a.root.visible = false
    })
    if (s.ridge || s.metro) this.vfx.length = 0
    if (s.ridge) return this.hills.frame(this, s, dt, options)
    if (s.metro) return this.metroView(s, dt, options)
    const { p, k } = s,
      battle = isBattle(k) || s.roamMode === 'fight'
    const narrow = innerWidth < 700 || innerWidth / innerHeight < 1
    if (this.night !== s.night) this.effects()
    this.stage?.animate(options.still ? 0 : s.t)
    if (this.town.visible) this.blocks.update(p, s.night, this.small, s.roam ? districtOf(p) : s.zone)
    const [a, b] = dir(s.view + (s.orbit || 0))
    const haul = s.k === 'L' || [3, 4, 6].includes(s.save.model)
    let back = s.walls
      ? 6.8
      : s.car
        ? (haul ? 7.6 : 6.4) + Math.min(1.1, Math.abs(p.speed) * 0.032)
        : battle
          ? 6.55
          : 3.88
    let elevation = s.walls ? 16 : s.car ? (haul ? 3.36 : 2.63) + (s.polar || 0) : battle ? 5.82 : 2.2,
      look = s.walls ? 0 : s.car ? 3.1 : battle ? 1.46 : 1.34
    if (narrow) {
      back *= 1.2
      elevation *= 1.14
    }
    if (options.high && !s.walls) {
      elevation += 3
      back += 1
    }
    if (this.town.visible) {
      while (back > 1.6) {
        const x = p.x - a * back,
          z = p.z - b * back
        if (Math.abs(x - nearby(x)) < 11.08 || Math.abs(z - nearby(z)) < 11.08) break
        back -= 0.28
      }
    }
    // The fight camera moves toward the middle of the ring and keeps the nearest rival in frame.
    const arena = isBattle(k)
    let cx = p.x,
      cz = p.z
    if (arena) {
      const crowd = s.foes.filter((f) => f.hp > 0).sort((l, r) => dist(p, l) - dist(p, r))
      const focus = crowd[0] || s.target || s.origin
      cx += (focus.x - p.x) * 0.22 + (s.origin.x - p.x) * 0.16
      cz += (focus.z - p.z) * 0.22 + (s.origin.z - p.z) * 0.16
      const reach = clamp(dist(p, focus) * 0.33 - 1, 0, 2.6)
      const f = (s.cameraFocus ??= { x: cx, z: cz, reach })
      const w = Math.min(1, dt * 6.7)
      f.x += (cx - f.x) * w
      f.z += (cz - f.z) * w
      f.reach += (reach - f.reach) * w
      cx = f.x
      cz = f.z
      back = Math.min(7, 6.2 + f.reach)
      elevation = 6.85 + f.reach + (narrow ? 2.3 : 0) + (options.high ? 2.1 : 0)
      look = 0.36
    }
    const shake = options.still ? 0 : s.impact
    const camera = this.camera
    camera.position.set(cx - a * back + shake * (Math.random() - 0.5), elevation, cz - b * back)
    if (arena) {
      camera.position.x = clamp(camera.position.x, s.origin.x - 10, s.origin.x + 10)
      camera.position.z = clamp(camera.position.z, s.origin.z - 10, s.origin.z + 14)
    }
    camera.lookAt(
      cx + a * look,
      s.walls ? 0 : s.car ? (haul ? 1.62 : 1.25) : battle ? 0.6 : 1.18,
      cz + b * look,
    )
    let fov =
      (s.car ? 55 + Math.min(7, Math.abs(p.speed) * 0.24) : battle || s.walls ? 60 : 55) +
      (narrow ? 8 : 0) +
      (p.nitro ? 6 : 0)
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    camera.updateMatrixWorld()
    this.sun.position.set(p.x - 23, 36, p.z - 19)
    this.sun.target.position.set(p.x, 0, p.z)
    this.sky.position.copy(camera.position)
    this.sky.material.uniforms.time.value = s.t
    this.dust.position.set(p.x, 0, p.z)
    this.dust.material.uniforms.time.value = s.t
    this.poolLight.position.set(p.x, 0.167, p.z)
    this.poolLight.visible = s.night && !s.car
    this.footShadow.visible = !s.car
    if (s.roam && !s.car && !battle && s.save.mission >= 44 && s.hero === 3) {
      for (const [i, side] of [-1, 1].entries())
        this.human(
          3,
          { x: p.x + 1.03 * b * side - a * 1.4, z: p.z - 1.03 * a * side - b * 1.4, yaw: p.yaw },
          dt,
          p.speed ? 'Walk' : 'Happy',
          1.4,
          0.03,
          0x003054,
          0.61,
        )
    }
    if (s.car) {
      const m = this.vehicle(p, [0xff4729, 0x02a6e6, 0xffb531, 0x06c893][s.save.ride], s.k === 'L' ? 11 : 10)
      if (p.drift) m.rotation.y += angle(p.yaw - s.view) * 0.43
      // Momo rides on the dashboard and stays inside the canopy.
      if ((s.job.id < 12 || s.job.id === 44 || s.roam) && s.k !== 'L' && !s.save.model) {
        const [dx, dz] = dir(p.yaw)
        this.human(
          3,
          { x: p.x + 0.29 * dz + 0.69 * dx, z: p.z - 0.29 * dx + 0.69 * dz, yaw: p.yaw },
          dt,
          'SeatHappy',
          1,
          0.575,
          0,
          0.29,
        )
      }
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
      if (s.hero !== 3) {
        if (p.dodge > 0) motion = 'Dodge'
        else if (p.y > 0.04) motion = 'Jump'
        else if (p.attack > 0) motion = p.special ? 'Hype' : p.heavy ? 'Heavy' : 'Punch'
        else if (motion === 'Walk' && p.speed > 2.2) motion = 'Run'
      }
      if (s.hero === 3) {
        motion =
          p.flash > 0 || p.attack > 0 ? 'Ability' : p.y > 0.03 ? 'Bounce' : p.speed > 0.05 ? 'Walk' : 'Idle'
      }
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
      root.rotation.z = s.hero === 3 && p.dodge > 0 ? Math.sin(p.dodge * 10) * 0.64 : 0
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
      if (k !== 'C' && dist(p, q) > 3)
        this.vehicle(q, [0x7993a8, 0x163459, 0xdfac40, 0xcddce1, 0xa74a44][q.id % 5])
    if (!s.car) for (const q of s.parked || []) this.vehicle(q, 0xff4729)
    if (!s.walls && !battle && k !== 'C') {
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
      this.label(s.rival, 2.5, k === 'T' ? 'COURIER' : 'RIVAL')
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
      const scale = f.chief ? 1.24 : 1
      this.human(
        f.chief ? [4, 5, 6, 8, 9][s.beat.amount - 1] : 4 + f.style,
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
      this.box(q.x, 0.83, q.z, 0.41, 0.55, 0.41, 0xffefc5)
      this.box(q.x, 1.134, q.z, 0.49, 0.091, 0.49, 0x283444)
      this.box(q.x, 1.205, q.z, 0.446, 0.06, 0.446, 0x192235)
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
    const way = s.pin ? ridePath(s)[1] : s.target
    if (way) this.marker(way, s.car ? 8 : s.walls ? 1.84 : k === 'F' ? 3 : 1.65, gold, s)
    if (s.walls && (s.scan > 0 || s.assisted)) {
      const path = ventTrail(s)
      for (let i = 1; i < Math.min(7, path.length); i++) {
        const a = path[i - 1],
          b = path[i]
        for (let j = 0; j < 4; j++) {
          const frac = (j + ((s.t * 2) % 1)) / 4
          this.box(a.x + (b.x - a.x) * frac, 0.09, a.z + (b.z - a.z) * frac, 0.21, 0.05, 0.21, 0x7fffe3)
        }
      }
    }
    if (way && (s.car || s.k === 'F')) {
      const d = dist(way, p)
      const heading = Math.atan2(way.x - p.x, p.z - way.z)
      const end = s.route?.[s.idx + 2]
      for (let j = 1; j <= 6; j++) {
        const f = (j + ((s.t * 1.5) % 1)) * (s.car ? 7 : 3)
        if (f > d - 2) break
        for (const side of [-1, 1]) {
          const x = Math.sin(heading),
            z = -Math.cos(heading)
          const m = this.box(
            p.x + f * x + side * z * 0.33,
            0.075,
            p.z + f * z - side * x * 0.33,
            0.93,
            0.035,
            0.16,
            0xffda64,
            0.74,
          )
          m.rotation.y = -heading + side * 0.68
        }
      }
      if (end && d < 52) {
        const to = Math.atan2(end.x - way.x, way.z - end.z)
        for (let j = 1; j < 4; j++) {
          const at = j * 4
          this.box(
            way.x + Math.sin(to) * at,
            0.079,
            way.z - Math.cos(to) * at,
            0.36,
            0.025,
            2.4,
            blue,
          ).rotation.y = -to
        }
      }
    }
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
    this.gl.render(this.scene, camera)
  }
}
