import { Vector3 as V, Quaternion as Q } from '../vendor/three.js'
import { clamp } from './city.js'
import { strikePose } from './strikes.js'
export { strikeBones } from './strikes.js'

// Handle centres in the founder's local frame, in metres.
export const glideGrip = { side: 0.303, height: 1.736, forward: 0.189 }

// On the two original suits the sleeves touch the coat in the bind pose.
// A few vertices were bound across that gap, stretching a jacket triangle
// from elbow to belt during a strike. Below the armpits the sleeves and
// torso are separate connected surfaces. Join UV seams, then remove the
// weights from the wrong surface, with a feather up to the shoulder.
const tailored = new WeakMap()
function fitSleeves(mesh) {
  const source = mesh.geometry
  if (tailored.has(source)) return tailored.get(source)
  const { position, skinWeight, skinIndex } = source.attributes
  const names = mesh.skeleton.bones.map((b) => b.name)
  if (
    !source.index ||
    !skinIndex ||
    !skinWeight ||
    !['Hips', 'LeftForeArm', 'RightForeArm'].every((n) => names.includes(n))
  )
    return source
  const armpit = 1.174
  const vertices = position.count
  const parent = new Int32Array(vertices).fill(-1)
  const weld = new Map()
  const component = (i) => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]]
      i = parent[i]
    }
    return i
  }
  const join = (a, b) => {
    if (parent[a] >= 0 && parent[b] >= 0) parent[component(a)] = component(b)
  }
  let left = -1,
    right = -1
  for (let i = 0; i < vertices; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i)
    if (y >= armpit) continue
    parent[i] = i
    // Pack the metre-scale suit coordinates at a 10 micrometre seam tolerance.
    const key = (Math.round(y * 1e5) * 131072 + Math.round(x * 1e5)) * 65536 + Math.round(z * 1e5)
    if (weld.has(key)) join(i, weld.get(key))
    else weld.set(key, i)
    if (y > 0.95 && y < 1.03) {
      if (left === -1 || x > position.getX(left)) left = i
      if (right === -1 || x < position.getX(right)) right = i
    }
  }
  if (left === -1 || right === -1) return source
  const indices = source.index.array
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2]
    join(a, b)
    join(b, c)
    join(c, a)
  }
  left = component(left)
  right = component(right)
  if (left === right) return source
  const geo = source.clone()
  const arms = names.map((name) => /Arm$|Hand$|Shoulder$/.test(name))
  const out = geo.attributes.skinWeight,
    mapped = geo.attributes.skinIndex
  for (let i = 0; i < vertices; i++) {
    const y = position.getY(i)
    if (parent[i] < 0 || y < 0.78) continue
    const part = component(i),
      sleeve = part === left || part === right
    let keep = 0
    for (let k = 0; k < 4; k++)
      if (arms[skinIndex.getComponent(i, k)] === sleeve) keep += skinWeight.getComponent(i, k)
    if (keep > 0.9999) continue
    const fade = clamp((armpit - y) / 0.109, 0, 1)
    const repair = fade * fade * (3 - 2 * fade)
    if (keep < 0.001) {
      const bone = names.indexOf(sleeve ? (part === left ? 'LeftForeArm' : 'RightForeArm') : 'Hips')
      mapped.setW(i, bone)
      const sum = skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i)
      const scale = sum ? (1 - repair) / sum : 0
      out.setXYZW(
        i,
        skinWeight.getX(i) * scale,
        skinWeight.getY(i) * scale,
        skinWeight.getZ(i) * scale,
        sum ? repair : 1,
      )
    } else {
      for (let k = 0; k < 4; k++) {
        const linked = arms[skinIndex.getComponent(i, k)] === sleeve
        out.setComponent(i, k, skinWeight.getComponent(i, k) * (1 - repair + (linked ? repair / keep : 0)))
      }
    }
  }
  tailored.set(source, geo)
  return geo
}

// Work in the actor's own metre-scale coordinate space. The imported skeletons
// have different rest orientations and limb lengths, even with matching names.
export function founderMotion(root, body) {
  const bones = {}
  const fists = []
  body.traverse((o) => {
    if (o.isBone) bones[o.name] = o
    const index = o.morphTargetDictionary?.Fist
    if (o.isSkinnedMesh && index !== undefined) fists.push([o.morphTargetInfluences, index])
  })
  const coat = body.getObjectByName('char1')
  if (
    coat?.isSkinnedMesh &&
    !fists.length &&
    (body.getObjectByName('Mac_multiview_head') || body.getObjectByName('Sean_multiview_head'))
  )
    coat.geometry = fitSleeves(coat)
  function grip(amount) {
    for (const [influences, index] of fists) influences[index] = amount
  }
  const undo = new Map()
  const handSizes = new Map()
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
  // These models end at the wrist. Compress the palm along its local finger
  // axis and bring the knuckles in line with the forearm during a strike.
  function closeHand(bone, amount) {
    remember(bone)
    if (!fists.length) {
      handSizes.set(bone, bone.scale.clone())
      bone.scale.multiply(new V(1 + 0.07 * amount, 1 - 0.37 * amount, 1 + 0.1 * amount))
    }
    bone.quaternion.slerp(new Q(), 0.78 * amount)
    bone.updateMatrixWorld(true)
  }
  const rig = { bones, body, at, aim, chain, tilt, closeHand }
  return {
    restore() {
      for (const [b, q] of undo) b.quaternion.copy(q)
      undo.clear()
      for (const [bone, scale] of handSizes) bone.scale.copy(scale)
      handSizes.clear()
      grip(0)
      body.position.set(0, 0, 0)
    },
    update(motion, dt, elapsed, speed) {
      if (motion !== lastMotion) {
        lastMotion = motion
        time = 0
      }
      time += dt
      if (strikePose(motion, Number.isFinite(elapsed) ? elapsed : time / 0.5, rig)) {
        grip(motion === 'Nova' ? 0.16 : motion === 'Parry' ? 0.58 : 1)
        return
      }
      const running = motion === 'Run',
        jump = motion === 'Jump',
        glide = motion === 'Glide',
        dodge = motion === 'Dodge'
      const striking = ['Punch', 'Heavy', 'Hype'].includes(motion),
        guard = motion === 'Block'
      const hit = motion === 'Hit'
      grip(running ? 0.45 : glide || guard || striking || dodge || motion === 'Fight_Idle' ? 1 : 0)
      if (!running && !jump && !glide && !dodge && !striking && !guard && !hit && motion !== 'Fight_Idle')
        return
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
      const twist = glide ? 0.035 * Math.sin(cycle) : running ? 0.16 * Math.cos(cycle) : 0.24 - thrust * 0.54
      const lean = glide ? -0.11 : running ? 0.255 : dodge ? 0.47 : 0.129 + thrust * 0.095 - recoil * 0.29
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
        // The wrist joint sits outboard and below the centre of a closed hand.
        if (glide) palm = new V(d * (glideGrip.side + 0.041), glideGrip.height - 0.056, glideGrip.forward)
        else if (running || jump) {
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
        if (glide) foot = new V(d * 0.154, 0.236 + 0.037 * stride, 0.055 + d * 0.115 + 0.043 * stride)
        else if (running)
          foot = new V(d * 0.113, 0.104 + 0.345 * lift * lift, 0.38 * stride - 0.11 - 0.24 * lift)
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
