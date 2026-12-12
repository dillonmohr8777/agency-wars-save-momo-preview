import { Runners } from './runners-3d.js'
import { MailRig } from './sky-courier.js'
import * as T from '../vendor/three.js'
import { makeRelay } from './switchyard.js'
import { makeNeighbor } from './neighbors.js'
import { hubs, pickups, goods } from './frequency.js'
import { dist, clamp } from './city.js'
import { bloomTexture } from './harbor.js'

// Salvage is recognizable by its physical silhouette as well as its color.
function propSet() {
  const box = new T.BoxGeometry(1, 1, 1)
  const roll = new T.CylinderGeometry(1, 1, 1, 14)
  const loop = new T.TorusGeometry(1, 0.17, 8, 20)
  const navy = 0x15243a,
    white = 0xffe2a6
  function form(paint) {
    const parts = []
    const add = (g, x, y, z, w, h, d, color, rot = 0) => {
      const a = g.toNonIndexed()
      a.scale(w, h, d).rotateX(rot).translate(x, y, z)
      const colors = [],
        v = new T.Color(color)
      for (let j = 0; j < a.attributes.position.count; j++) colors.push(v.r, v.g, v.b)
      a.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      parts.push(a)
    }
    paint(add)
    const geo = T.mergeGeometries(parts)
    parts.forEach((x) => x.dispose())
    return new T.Mesh(
      geo,
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.16 }),
    )
  }
  const coil = form((add) => {
    for (let i = -3; i < 4; i++) add(loop, 0, 0, 0.038 * i, 0.132, 0.132, 0.13, i % 2 ? 0xfe7933 : 0xffbb6b)
    for (const x of [-0.177, 0.177]) add(box, x, 0, 0, 0.04, 0.12, 0.35, navy)
    add(box, 0, 0.147, 0, 0.08, 0.034, 0.32, white)
  })
  const lens = form((add) => {
    add(roll, 0, 0, 0, 0.18, 0.082, 0.18, 0x346481, Math.PI / 2)
    add(roll, 0, 0, 0, 0.149, 0.104, 0.149, 0x59eeff, Math.PI / 2)
    add(box, 0.12, -0.163, 0, 0.07, 0.17, 0.095, white)
    for (const side of [-1, 1]) add(box, -0.05, 0.068, 0.056 * side, 0.1, 0.027, 0.006, 0xeeffff)
  })
  const bolt = form((add) => {
    add(roll, 0, 0, 0, 0.115, 0.37, 0.115, 0xf5d2a5, Math.PI / 2)
    add(roll, 0, 0, 0, 0.048, 0.385, 0.048, navy, Math.PI / 2)
    for (const side of [-1, 1]) add(roll, 0, 0, 0.108 * side, 0.126, 0.047, 0.126, 0xe96027, Math.PI / 2)
  })
  const tape = form((add) => {
    add(box, 0, 0, 0, 0.58, 0.36, 0.095, navy)
    for (const s of [-1, 1]) {
      add(box, 0, 0.04, 0.05 * s, 0.53, 0.22, 0.01, 0xd9d6ad)
      add(box, 0, 0.115, 0.061 * s, 0.53, 0.052, 0.01, 0xfe6227)
      for (const j of [-1, 1]) {
        add(roll, 0.14 * j, 0.007, 0.058 * s, 0.062, 0.017, 0.062, 0x2f3742, Math.PI / 2)
        add(roll, 0.14 * j, 0.007, 0.068 * s, 0.029, 0.015, 0.029, white, Math.PI / 2)
      }
    }
  })
  box.dispose()
  roll.dispose()
  loop.dispose()
  return [coil, lens, bolt, tape]
}

export class StreetCast {
  constructor(scene) {
    this.root = new T.Group()
    this.mail = new MailRig(this.root)
    this.couriers = new Runners(this.root)
    scene.add(this.root)
    const pack = propSet()
    this.items = pickups.map((q) => pack[q.item].clone())
    this.neighbors = hubs.map(({ d }) => makeNeighbor(d))
    this.radios = hubs.map(({ d, relay }) => {
      const r = makeRelay(d)
      r.root.position.set(relay.x, 0.137, relay.z)
      r.root.rotation.y = -Math.PI / 2
      return r
    })
    this.tapes = hubs.map(() => pack[3].clone())
    const shade = new T.Mesh(
      new T.PlaneGeometry(0.85, 0.85),
      new T.MeshBasicMaterial({
        map: bloomTexture(),
        color: 0x10121c,
        transparent: true,
        opacity: 0.73,
        depthWrite: false,
      }),
    )
    shade.rotation.x = -Math.PI / 2
    this.shadows = pickups.map((q) => {
      const shadow = shade.clone()
      shadow.position.set(q.x, 0.146, q.z)
      return shadow
    })
    this.root.add(
      ...this.items,
      ...this.tapes,
      ...this.shadows,
      ...this.neighbors.map((a) => a.root),
      ...this.radios.map((a) => a.root),
    )
    this.pointer = new T.Group()
    const ring = new T.Mesh(
      new T.TorusGeometry(0.135, 0.027, 8, 4),
      new T.MeshBasicMaterial({ color: 0xffc651 }),
    )
    const core = new T.Mesh(new T.SphereGeometry(0.041, 8, 6), new T.MeshBasicMaterial({ color: 0xffffff }))
    this.pointer.add(ring, core)
    this.root.add(this.pointer)
  }
  frame(world, s, dt, t, focus) {
    const f = s.save.frequency
    const p = s.p
    const target = s.field.target
    this.mail.frame(world, s, dt, t)
    this.couriers.frame(world, s, dt, t, focus)
    this.pointer.visible =
      !s.mail && !s.errand && !focus && !!target && dist(p, target) < 65 && s.roamMode !== 'fight'
    if (this.pointer.visible) {
      this.pointer.position.set(
        target.x,
        (target.kind === 'tape' ? 1.5 : target.kind === 'relay' ? 2.75 : 2.43) + 0.058 * Math.sin(t * 3),
        target.z,
      )
      this.pointer.scale.setScalar(clamp(dist(target, p) * 0.068, 1, 3.5))
      this.pointer.quaternion.copy(world.camera.quaternion)
    }
    for (const { d, relay, tape } of hubs) {
      const r = this.radios[d],
        a = this.neighbors[d],
        resident = s.residents[d]
      r.root.visible = dist(relay, p) < 97
      if (r.root.visible) r.update(t, f.dials[d], f.power[d], dist(relay, p) < 10)
      const range = dist(resident, p)
      a.root.visible = range < 69
      if (a.root.visible) {
        const talking = focus === resident
        a.root.position.set(resident.x, 0.139, resident.z)
        a.root.rotation.y = talking ? -0.71 : resident.yaw
        a.animate(dt, {
          time: t,
          moving: !talking && resident.walking,
          panic: resident.panic,
          powered: f.power[d],
          talking,
          turn: talking ? 0 : clamp(resident.turn, -0.65, 0.65),
        })
        if (!focus && range < 17 && range > 4) world.label(resident, 2.17, resident.name, '#feeed8')
      }
      const item = this.tapes[d]
      item.visible = !f.tapes[d] && dist(tape, p) < 54
      if (item.visible) {
        item.position.set(tape.x, 0.74 + 0.12 * Math.sin(t * 1.81), tape.z)
        item.rotation.set(0.15, t * 1.7, -0.09)
        if (!focus && s.scan > 0) world.label(tape, 1.22, 'Lost tape', '#8cfcff')
      }
    }
    for (const q of pickups) {
      const mesh = this.items[q.id]
      const range = dist(q, p)
      mesh.visible = this.shadows[q.id].visible = range < 34 && f.salvage[q.id] <= f.market.clock
      if (!mesh.visible) continue
      mesh.position.set(q.x, 0.51 + 0.067 * Math.sin(3 * t + q.id), q.z)
      mesh.rotation.set(0.24, t * 1.08 + q.id, -0.21)
      mesh.scale.setScalar(s.scan > 0 ? 1.35 : 1)
      if (!focus && s.scan > 0 && range < 14) world.label(q, 0.99, goods[q.item], '#a8fff6')
    }
  }
  // Keep a real street and the other storefronts in the shot behind a conversation.
  inspect(cam, q) {
    const portrait = innerWidth / innerHeight < 1.05,
      relay = q.kind === 'relay'
    const dist = relay ? (portrait ? 4.95 : 3.78) : portrait ? 3.24 : 2.3
    const y = relay ? 1.39 : 1.53
    cam.fov = portrait ? 51 : 38
    const zOffset = relay ? 0 : dist * 0.78
    cam.position.set(q.x - dist * (relay ? 1 : 0.62), y + 0.12, q.z + zOffset)
    cam.lookAt(q.x, y, q.z)
    const w = innerWidth,
      h = innerHeight
    cam.setViewOffset(w, h, portrait ? 0 : -w * 0.215, portrait ? h * 0.255 : 0, w, h)
    cam.updateMatrixWorld()
  }
}
