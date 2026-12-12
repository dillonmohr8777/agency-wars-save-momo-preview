import { Vector3 as V, Quaternion as Q } from '../vendor/three.js'
import { clamp } from './city.js'

// Work in the actor's own metre-scale coordinate space. The imported skeletons
// have different rest orientations and limb lengths, even with matching names.
export function founderMotion(root, body) {
  const bones = {}
  body.traverse((o) => {
    if (o.isBone) bones[o.name] = o
  })
  const undo = new Map()
  let cycle = 0,
    lastMotion = '',
    time = 0
  function remember(bone) {
    if (!undo.has(bone)) undo.set(bone, bone.quaternion.clone())
  }
  function aim(joint, tip, where) {
    remember(joint)
    const here = joint.getWorldPosition(new V())
    const was = tip.getWorldPosition(new V()).sub(here).normalize()
    const to = root.localToWorld(where.clone()).sub(here).normalize()
    const parent = joint.parent.getWorldQuaternion(new Q())
    const delta = new Q().setFromUnitVectors(was, to)
    const pose = parent.clone().invert().multiply(delta).multiply(parent)
    joint.quaternion.premultiply(pose).normalize()
    joint.updateMatrixWorld(true)
  }
  const at = (b) => root.worldToLocal(b.getWorldPosition(new V()))
  function chain(top, mid, tip, target, pole) {
    const a = at(top),
      b = at(mid),
      c = at(tip)
    const u = a.distanceTo(b),
      v = b.distanceTo(c)
    const dir = target.clone().sub(a),
      length = clamp(dir.length(), Math.abs(u - v) + 0.002, u + v - 0.001)
    dir.normalize()
    const reach = (u * u + length * length - v * v) / (2 * length)
    const end = a.clone().addScaledVector(dir, length)
    const bend = pole.addScaledVector(dir, -pole.dot(dir)).normalize()
    const elbow = a
      .addScaledVector(dir, reach)
      .addScaledVector(bend, Math.sqrt(Math.max(0, u * u - reach * reach)))
    aim(top, mid, elbow)
    aim(mid, tip, end)
  }
  return {
    restore() {
      for (const [b, q] of undo) b.quaternion.copy(q)
      undo.clear()
      body.position.set(0, 0, 0)
    },
    update(motion, dt, elapsed, speed) {
      if (motion !== lastMotion) {
        lastMotion = motion
        time = 0
      }
      time += dt
      const running = motion === 'Run',
        jump = motion === 'Jump',
        dodge = motion === 'Dodge'
      const striking = ['Punch', 'Heavy', 'Hype'].includes(motion),
        guard = motion === 'Block'
      const hit = motion === 'Hit'
      if (!running && !jump && !dodge && !striking && !guard && !hit && motion !== 'Fight_Idle') return
      cycle += dt * Math.PI * 2 * (running ? 1.54 + speed * 0.22 : 0.73)
      const recoil = hit ? Math.sin(Math.PI * Math.min(1, time / 0.23)) : 0
      const duration = motion === 'Heavy' ? 0.69 : motion === 'Hype' ? 0.87 : 0.36
      const t =
        Number.isFinite(elapsed) && elapsed >= 0
          ? Math.min(1, elapsed / duration)
          : (time % duration) / duration
      const thrust = striking ? Math.sin(Math.PI * Math.pow(t, 0.64)) ** 3 : 0
      body.position.y = running
        ? -0.044 + 0.045 * Math.cos(2 * cycle)
        : dodge
          ? -0.21
          : jump
            ? -0.057
            : -0.057 + 0.006 * Math.sin(cycle)
      body.updateWorldMatrix(true, true)
      function tilt(name, x, y, z) {
        const bone = bones[name]
        remember(bone)
        const parent = bone.parent.getWorldQuaternion(new Q())
        const space = parent.invert().multiply(root.getWorldQuaternion(new Q()))
        const delta = new Q().setFromAxisAngle(new V(1, 0, 0), x)
        delta.multiply(new Q().setFromAxisAngle(new V(0, 1, 0), y))
        delta.multiply(new Q().setFromAxisAngle(new V(0, 0, 1), z))
        bone.quaternion.premultiply(space.clone().multiply(delta).multiply(space.invert()))
        bone.updateMatrixWorld(true)
      }
      const twist = running ? 0.16 * Math.cos(cycle) : 0.24 - thrust * 0.54
      const lean = running ? 0.255 : dodge ? 0.47 : 0.129 + thrust * 0.095 - recoil * 0.29
      tilt('Spine02', lean * 0.72, twist * 0.4, dodge ? 0.33 : 0)
      tilt('Spine01', lean * 0.28, twist * 0.6, running ? 0.055 * Math.sin(cycle) : 0)
      tilt('neck', -lean * 0.63, -twist * 0.54, 0)
      tilt('Head', -lean * 0.32, -twist * 0.4, 0)
      for (const side of ['Left', 'Right']) {
        const d = side === 'Left' ? 1 : -1
        const upper = bones[side + 'Arm'],
          lower = bones[side + 'ForeArm'],
          hand = bones[side + 'Hand']
        const hip = bones[side + 'UpLeg'],
          shin = bones[side + 'Leg'],
          ankle = bones[side + 'Foot']
        const phase = cycle + (d === 1 ? 0 : Math.PI)
        const stride = Math.cos(phase),
          lift = Math.max(0, -Math.sin(phase))
        const extended = motion === 'Hype' || (motion === 'Heavy' ? d === -1 : d === 1)
        const power = extended ? thrust : 0
        let palm
        if (running || jump) {
          const drive = running ? stride : d
          palm = new V(d * (0.235 - 0.07 * drive), 1.219 + 0.218 * drive, 0.215 + 0.268 * drive)
        } else if (dodge) palm = new V(d * 0.32, 1.04, 0.19)
        else {
          const y = guard ? 1.46 : 1.364 + 0.058 * d
          palm = new V(
            d * (guard ? 0.131 : 0.161) - d * 0.046 * power,
            y + 0.055 * power,
            0.319 + power * 0.395 + (d === 1 ? 0.064 : 0),
          )
        }
        chain(upper, lower, hand, palm, new V(d * 0.53, -1, -0.52))
        let foot
        if (running) foot = new V(d * 0.113, 0.104 + 0.345 * lift * lift, 0.38 * stride - 0.11 - 0.24 * lift)
        else if (jump) foot = new V(d * 0.153, d > 0 ? 0.39 : 0.29, d > 0 ? 0.17 : -0.44)
        else foot = new V(d * (dodge ? 0.29 : 0.183), 0.103, d === 1 ? 0.12 : -0.242)
        chain(hip, shin, ankle, foot, new V(d * 0.12, 0.18, 1))
        const toe = bones[side + 'ToeBase']
        const landing = at(ankle)
        aim(ankle, toe, landing.add(new V(d * 0.03, -0.054 - (running ? lift * 0.097 : 0), 0.117)))
      }
    },
  }
}
