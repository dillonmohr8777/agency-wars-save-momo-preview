import * as T from '../vendor/three.js'
import { Batch, joint, mesh, half } from './under-depot.js'
import { bloomTexture } from './harbor.js'
import { sun } from './surfaces.js'
import { audience } from './ring-crowd.js'
import { backdrop } from './ring-city.js'
import { shows, deck, marquees, ropes } from './ring-press.js'

const frame = 0x1b2438,
  steel = 0x415365
const lighting = [
  // sky bounce, ground, key, backlight, fog, density
  [0xbde4ff, 0xf7ab88, 0xffe3b4, 0x8ccaff, 0xb69289, 0.0104],
  [0x90c4ff, 0xb3afca, 0xffebb9, 0x4cefff, 0x1e4255, 0.012],
  [0xb9c6fd, 0xdf969c, 0xffdfae, 0xff6946, 0x492130, 0.016],
]
function glow(parent, x, y, z, shade, radius, strength) {
  const m = new T.Sprite(
    new T.SpriteMaterial({
      color: shade,
      transparent: true,
      map: bloomTexture(),
      blending: T.AdditiveBlending,
      opacity: strength,
      depthWrite: false,
      fog: false,
    }),
  )
  m.position.set(x, y, z)
  m.scale.setScalar(radius)
  parent.add(m)
  return m
}

// Opaque rigging and practical lamps sit above the audience. Only the short
// cones directly below the fixtures use blended geometry.
function gantry(parent, show, side, board, small) {
  const b = new Batch()
  const width = side % 2 ? 8.4 : 10.3
  const top = 4.26
  const portal = joint(parent)
  const mounting = new Batch()
  const face = mesh(portal, new T.PlaneGeometry(width, width * 0.25), board, 0, top, -16.85)
  face.renderOrder = 1
  mounting.box(0, top, -17.13, width + 0.31, width * 0.25 + 0.24, 0.52, frame)
  for (const d of [-1, 1]) {
    mounting.light(0, top + d * (width * 0.125 + 0.058), -16.84, width + 0.24, 0.067, 0.089, show.lamp)
    mounting.light(d * (width * 0.5 + 0.094), top, -16.84, 0.064, width * 0.25, 0.089, show.lamp)
    const x = d * 9.56
    for (const t of [-1, 1]) {
      b.box(x + t * 0.39, 3.05, -16.97, 0.12, 9.17, 0.12, steel)
      b.box(x + t * 0.39, 3.05, -17.81, 0.12, 9.17, 0.12, steel)
      b.box(0, 5.71 + t * 0.38, -17.27, 18.84, 0.12, 0.12, steel)
    }
    for (let k = 0; k < 9; k++) {
      b.box(x, k * 0.87 + 0.09, -16.96, 0.104, 1.13, 0.14, steel, 0, 0, k % 2 ? 0.7 : -0.7)
      b.box(d * (k + 0.48), 5.71, -17.27, 1.3, 0.1, 0.15, steel, 0, 0, k % 2 ? 0.68 : -0.68)
    }
    const y = 6.31
    b.box(x, y, -16.27, 3.09, 1.68, 0.41, frame, 0.29)
    // A grid of round-lens stadium lamps, with hoods and a warm halo.
    const shade = d > 0 ? 0xffe9c1 : 0xbcefff
    for (let u = -2; u <= 2; u++)
      for (const row of [-1, 1]) {
        b.drum(x + u * 0.575, y + row * 0.36, -15.94, 0.264, 0.28, steel, half + 0.28)
        b.drum(x + u * 0.575, y - 0.046 + row * 0.36, -15.78, 0.23, 0.06, shade, half + 0.28, 0, true)
      }
    glow(parent, x, y, -15.32, shade, 11.5, 0.66)
    const flag = d * 12.49
    b.box(flag, 3.71, -15.64, 1.34, 9.22, 0.67, frame)
    for (let j = 0; j < 9; j++) {
      b.light(
        flag,
        -0.11 + j * 0.85,
        -15.23,
        1.08,
        0.32,
        0.055,
        j % 3 === 0 ? show.lamp : show.main,
        0,
        0,
        d * 0.37,
      )
    }
    if (!small) {
      const cone = new T.CylinderGeometry(0.62, 2.6, 7.5, 16, 1, true)
      const mist = new T.ShaderMaterial({
        uniforms: { ink: { value: new T.Color(shade) } },
        vertexShader: `
          varying vec2 f;
          void main(){f=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
        `,
        fragmentShader: `
          varying vec2 f; uniform vec3 ink;
          void main(){gl_FragColor=vec4(ink,.045*pow(f.y,1.6)*(.33+.67*pow(abs(cos(f.x*6.283)),2.)));}
        `,
        depthWrite: false,
        transparent: true,
        blending: T.AdditiveBlending,
      })
      const beam = mesh(parent, cone, mist, x - d * 1.18, 3.05, -14.38)
      beam.rotation.set(-0.41, 0, -d * 0.36)
    }
  }
  mounting.finish(portal)
  b.finish(parent)
  return portal
}

function stand(parent, show, strip, small) {
  const b = new Batch()
  for (let row = 0; row < (small ? 2 : 3); row++) {
    const h = 0.47 + 0.51 * row
    b.box(0, h * 0.5 - 1.23, -12.74 - row * 1.19, 23, h, 1.2, frame)
  }
  b.box(0, 0.01, -11.83, 22, 0.61, 0.22, frame)
  b.light(0, 0.345, -11.83, 22, 0.034, 0.27, show.lamp)
  for (const d of [-1, 1]) {
    const a = mesh(parent, new T.PlaneGeometry(10.64, 0.58), strip, d * 5.43, 0, -11.7)
    a.renderOrder = 1
  }
  for (let x = -10; x <= 10; x += 2) b.box(x, 0.04, -11.88, 0.073, 0.83, 0.11, steel)
  b.finish(parent)
}

// Everything except the common bloom texture is owned by this venue.
// Rounds in one venue reuse all meshes. A venue switch releases GPU resources.
function release(group) {
  const owned = new Set()
  group.traverse((o) => {
    if (o.isInstancedMesh) o.dispose()
    if (o.geometry && !o.isSprite) owned.add(o.geometry)
    if (o.material) {
      owned.add(o.material)
      if (o.material.map && o.material.map !== bloomTexture()) owned.add(o.material.map)
    }
  })
  for (const item of owned) item.dispose()
  group.clear()
}

// An instanced stand has a long, shallow footprint. Its bounding sphere can
// intersect the camera even with every seat behind it, so cull the box first.
function standInView(projection, side, x, z) {
  const p = projection.elements
  let outside = 31
  const a = side * half,
    cs = Math.cos(a),
    sn = Math.sin(a)
  for (const u of [-11.75, 11.75])
    for (const d of [-15.85, -11.5])
      for (const y of [-1.27, 3.07]) {
        const X = x + cs * u + sn * d,
          Z = z - sn * u + cs * d
        const vx = p[0] * X + p[4] * y + p[8] * Z + p[12],
          vy = p[1] * X + p[5] * y + p[9] * Z + p[13]
        const w = p[3] * X + p[7] * y + p[11] * Z + p[15]
        outside &=
          (vx < -w ? 1 : 0) | (vx > w ? 2 : 0) | (vy < -w ? 4 : 0) | (vy > w ? 8 : 0) | (w < 0 ? 16 : 0)
        if (!outside) return true
      }
  return false
}

export class Ring {
  constructor(scene) {
    this.group = joint(scene)
    this.group.visible = false
    this.clock = { value: 0 }
    this.roar = { value: 0 }
    this.projection = new T.Matrix4()
  }
  build(venue, small) {
    release(this.group)
    this.venue = venue
    this.small = small
    const show = shows[venue],
      lights = lighting[venue]
    this.fog = new T.FogExp2(lights[4], lights[5])
    this.rim = new T.DirectionalLight(lights[3], venue === 0 ? 1.86 : 2.36)
    this.rim.position.set(7, 5, -15)
    this.group.add(this.rim, this.rim.target)
    deck(this.group, show, small, this.clock, this.roar)
    this.animate = backdrop(this.group, venue)
    const [board, strip] = marquees(show)
    this.ribbon = strip
    const populate = audience(show, this.clock, this.roar)
    this.sides = []
    for (let k = 0; k < 4; k++) {
      const side = joint(this.group)
      side.rotation.y = k * half
      const apron = joint(side),
        fans = joint(side),
        roof = joint(side)
      ropes(apron, show, k)
      stand(fans, show, strip, small)
      populate(fans, k, small)
      const portal = gantry(roof, show, k, board, small)
      this.sides.push({ apron, fans, roof, portal })
    }
  }
  update(s, dt, time, world) {
    const venue = s.arena.venue
    const small = world.small || Math.min(innerWidth, innerHeight) < 510
    if (this.venue !== venue || this.small !== small) this.build(venue, small)
    const { x, z } = s.origin
    this.group.position.set(x, 0, z)
    this.group.visible = true
    const [sky, ground, key] = lighting[venue]
    world.scene.fog = this.fog
    world.light.color.setHex(sky)
    world.light.groundColor.setHex(ground)
    world.light.intensity = venue === 0 ? 1.68 : 1.43
    world.sun.color.setHex(key)
    world.sun.intensity = venue === 0 ? 2.85 : 3.52
    world.sun.castShadow = true
    world.sun.position.set(x - 12, 19, z + 13)
    world.sun.target.position.set(x, 0, z)
    const cam = world.sun.shadow.camera
    if (cam.right !== 17) {
      Object.assign(cam, { left: -17, right: 17, bottom: -17, top: 17, near: 0.1, far: 67 })
      cam.updateProjectionMatrix()
    }
    sun.value = venue === 0 ? 0.46 : 0.07
    const dx = world.camera.position.x - x,
      dz = world.camera.position.z - z
    this.projection.multiplyMatrices(world.camera.projectionMatrix, world.camera.matrixWorldInverse)
    for (const [k, dist] of [-dz, -dx, dz, dx].entries()) {
      const { apron, fans, roof } = this.sides[k]
      apron.visible = dist < 10.18
      fans.visible = dist < 11.26 && standInView(this.projection, k, x, z)
      roof.visible = dist < 14.21
    }
    // Keep both ends of the sign in the portrait preview's off-axis framing.
    const sign = this.sides[0].portal,
      portrait = world.camera.aspect < 0.7
    sign.scale.x = portrait ? 0.88 : 1
    sign.position.x = portrait && s.arena.preview ? 1.43 : 0
    this.clock.value = time
    this.roar.value =
      time === 0 ? 0 : Math.min(1, Math.max(this.roar.value * Math.exp(-3.3 * dt), (s.impact || 0) * 6))
    this.ribbon.color.setScalar(0.92 + this.roar.value * 0.5)
    this.rim.intensity = (venue === 0 ? 1.86 : 2.36) + this.roar.value * 0.78
    this.animate?.(time)
  }
  dispose() {
    release(this.group)
    this.group.removeFromParent()
    this.sides = []
    this.animate = this.rim = this.ribbon = null
    this.venue = null
  }
}
