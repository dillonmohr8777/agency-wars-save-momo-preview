import { combatModel } from './fighters.js'
import * as T from '../vendor/three.js'
import { clamp } from './city.js'
import { lineAt } from './reels.js'

// The same articulated cast used on the street performs on the pier. Marks are
// in metres. Camera cuts follow the current speaker, then settle on the group.
export class Film {
  constructor(harbor, make, vehicle) {
    this.harbor = harbor
    this.group = new T.Group()
    this.copies = Array.from({ length: 6 }, () => make(3))
    this.crowne = make(combatModel(5), 5)
    this.van = vehicle
    this.group.add(this.van, this.crowne.root, ...this.copies.map((c) => c.root))
    this.group.visible = false
    harbor.scene.add(this.group)
  }
  reset() {
    this.group.visible = false
    const h = this.harbor
    h.sky.material.uniforms.noon.value = 0
    h.bot.body.traverse((o) => {
      if (o.isMesh) o.material.emissive.set(0)
    })
  }
  draw(gl, id, t, dt, still) {
    const h = this.harbor,
      c = h.camera,
      aspect = innerWidth / innerHeight
    const [who] = lineAt(id, t)
    const take = Math.min(3, Math.floor(t / 3.4)),
      u = clamp(t / 3.4 - take, 0, 1)
    const meeting = [11, 28, 43].includes(id),
      lost = id === 12
    const bots = [28, 41, 43].includes(id),
      signal = [18, 26, 36].includes(id)
    const close = who === 'Momo' || who.startsWith('Crownie')
    const escape = clamp((t - 1.7) / 4, 0, 1)
    const reveal = clamp((t - 6.5) / 3, 0, 1)
    const ex = escape * escape * (3 - 2 * escape)
    const date = still ? 0 : t
    h.sky.material.uniforms.time.value = date
    h.sky.material.uniforms.noon.value = id === 44 ? 0.78 : id === 1 ? 0.5 : 0
    h.water.material.uniforms.time.value = date
    h.dust.material.uniforms.time.value = date
    this.group.visible = true
    this.van.visible = lost
    this.van.rotation.y = -Math.PI / 2
    this.van.position.set(0.2 - 12 * ex, 0, -0.55)
    this.crowne.root.visible = meeting
    if (meeting)
      this.crowne.show({ x: 1.02, z: -0.13, yaw: Math.PI + 0.97 }, dt, who === 'Crowne' ? 'Present' : 'Idle')
    const positions = [-0.34, -1.02, meeting ? -1.66 : 0.87]
    const speaker = ['Dillon', 'Mac', 'Sean'].indexOf(who)
    for (let i = 0; i < 3; i++) {
      const actor = h.heroes[i],
        x = positions[i] + (lost ? -1.75 * ex : 0),
        z = lost ? 1.24 : i === 0 ? 0.12 : -0.23
      actor.root.visible = id !== 28 && id !== 41
      h.shadows[i].visible = actor.root.visible
      if (!actor.root.visible) continue
      const turn = lost ? 0.9 : meeting ? -0.64 : Math.sign(x) * 0.29
      actor.show(
        { x, z, yaw: Math.PI + turn },
        dt,
        lost && ex > 0.01 && ex < 1 ? 'Walk' : i === speaker ? 'Present' : id === 44 ? 'Greet' : 'Idle',
        1,
      )
      h.shadows[i].position.set(x, 0.001, z)
    }
    const botX = lost
      ? 0.3 - 12 * ex
      : id === 43
        ? 0.72 - 0.94 * reveal
        : id === 44
          ? Math.sin(t * 0.58) * 0.33
          : 0.09
    const botZ = lost ? -0.44 : id === 43 ? 0.63 + 0.51 * reveal : 0.81
    h.bot.root.visible = !lost || escape < 0.82
    h.bot.show(
      { x: botX, z: botZ, yaw: Math.PI + (meeting && !reveal ? -0.65 : Math.sin(date) * 0.26) },
      dt,
      lost ? 'SeatWorried' : close ? 'Ability' : signal ? 'Bounce' : 'Happy',
      1,
      lost ? 1.55 : 0.034 + 0.045 * Math.sin(date * 3),
      signal ? 0x08608a : 0,
      0.92,
    )
    for (const [i, copy] of this.copies.entries()) {
      copy.root.visible = bots
      if (!bots) continue
      const free = id === 43 || t > 3 + i * 1.14
      const j = i % 3
      const x = (i < 3 ? 1 : -1) * (0.44 + 0.28 * j)
      const z = 0.63 - 0.28 * j + (i === 1 || i === 4 ? 0.65 : 0)
      copy.show(
        { x, z, yaw: Math.PI + x * 0.47 },
        dt,
        free ? 'Happy' : 'Worried',
        1,
        0.06,
        free ? 0x055683 : 0x6e260f,
        0.44,
      )
    }
    // Forward tracking shot, close reaction and final wide. No physics or objective clocks run here.
    const cx = lost ? -1.22 * ex : close ? botX : who === 'Crowne' ? 1 : speaker >= 0 ? positions[speaker] : 0
    const y = lost ? 1.24 : close ? 0.61 : 1.48
    const wide = (take === 3 && id !== 12) || (take === 0 && id === 44) || lost
    const focus = wide ? 0.95 : y
    const d = wide ? Math.max(4.24, 4.45 / aspect) : Math.max(1.98, 1.63 / aspect)
    const slide = still ? 0.1 : (u - 0.5) * 0.32
    const center = wide && !lost ? 0 : cx
    c.fov = wide ? 35 : 38
    c.aspect = aspect
    c.updateProjectionMatrix()
    c.position.set(
      center + slide + (take % 2 ? 0.49 : -0.49),
      focus + (wide ? 0.36 : 0.15),
      d + (close ? 0.76 : lost ? 2.1 : 0.14),
    )
    c.lookAt(center, focus - 0.115, close ? 0.82 : 0)
    h.sky.position.copy(c.position)
    gl.render(h.scene, c)
  }
}
