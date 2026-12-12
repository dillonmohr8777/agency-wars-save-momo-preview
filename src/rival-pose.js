import { Vector3 as V, Quaternion as Q, Matrix4, Euler, BufferGeometry } from '../vendor/three.js'

// Individual rhythms and silhouettes, in rig space (+Z forward, +X left).
// Handedness, stance width, lead distance, shoulder angle, bounce, hand height.
const styles = [
  [-1, 0.172, 0.153, 0.28, 0.019, 0.014],
  [1, 0.192, 0.187, 0.39, 0.012, 0.036],
  [-1, 0.235, 0.17, 0.21, 0.013, -0.065],
  [1, 0.216, 0.19, 0.36, 0.012, -0.025],
  [-1, 0.18, 0.168, 0.42, 0.009, 0.044],
  [1, 0.229, 0.204, 0.26, 0.006, 0.017],
]
const clamp = (x) => Math.min(1, Math.max(0, x))
const smooth = (lo, hi, t) => {
  const x = clamp((t - lo) / (hi - lo))
  return x * x * (3 - 2 * x)
}
const mix = (a, b, t) => a + (b - a) * t

// Each held accessory is a separate run of triangles in the LOD0 export.
// Keep the original geometry for the street and films. Check each range
// against vertex and index counts and joint assignments before filtering.
const gear = {
  6: [12701, 46824, 11429, 12701], // remove Brayden's staff lanyard
  7: [13140, 47307, 12456, 12840], // clipboard and cup
  8: [13517, 46881, 12761, 13043], // portfolio
}
const contacts = new WeakMap()
// These models have one joint per hand. Form a relaxed fist in the spare
// fight mesh by curving each finger around the palm in wrist bind space.
function closeHands(mesh, geometry, skip) {
  const { position, normal, skinIndex } = geometry.attributes
  const padded = [0, 1, 5].includes(mesh.userData.fightStyle)
  const p = position.clone(),
    n = normal.clone()
  const local = new V(),
    axis = new V(0, 0, 1)
  for (const sign of [1, -1]) {
    const index = mesh.skeleton.bones.findIndex((b) => b.name === (sign === 1 ? 'LeftHand' : 'RightHand'))
    const wrist = mesh.skeleton.boneInverses[index],
      bind = wrist.clone().invert()
    const fingers = []
    let length = 0
    for (let i = 0; i < position.count; i++)
      if (skinIndex.getX(i) === index && !skip.has(i)) {
        local.fromBufferAttribute(position, i).applyMatrix4(wrist)
        if (local.y <= 0) continue
        length = Math.max(length, local.y)
        fingers.push(i)
      }
    if (length < 0.12 || length > 0.23) continue
    for (const i of fingers) {
      local.fromBufferAttribute(position, i).applyMatrix4(wrist)
      if (padded) {
        // Tuck the fingers and thumb into the padding, retaining the wrist seam.
        const fit = smooth(0, 0.052, local.y)
        local.x = mix(local.x, local.x * 0.16 - sign * 0.019, fit)
        local.y = mix(local.y, local.y * 0.33 + 0.029, fit)
        local.z = mix(local.z, local.z * 0.22 + 0.007, fit)
        local.applyMatrix4(bind)
        p.setXYZ(i, local.x, local.y, local.z)
        continue
      }
      local.multiplyScalar(1 / length)
      const x = -sign * local.x,
        y = local.y
      if (y <= 0.45) continue
      const bend = (y - 0.45) / 0.141
      const across = x - 0.08 - (y - 0.45) * 0.32
      const radius = Math.max(0.078, Math.min(0.208, 0.141 - across))
      const thumb = smooth(0.235, 0.345, x) * (1 - smooth(0.56, 0.705, y))
      const amount = smooth(0.45, 0.57, y) * (1 - thumb)
      local.x = mix(local.x, -sign * (0.221 - radius * Math.cos(bend)), amount)
      local.y = mix(y, 0.45 + radius * Math.sin(bend), amount)
      local.z *= 1 - 0.18 * amount
      local.multiplyScalar(length).applyMatrix4(bind)
      p.setXYZ(i, local.x, local.y, local.z)
      local
        .fromBufferAttribute(normal, i)
        .transformDirection(wrist)
        .applyAxisAngle(axis, sign * bend * amount)
        .transformDirection(bind)
      n.setXYZ(i, local.x, local.y, local.z)
    }
  }
  geometry.setAttribute('position', p)
  geometry.setAttribute('normal', n)
}
// Each outfit has different sole and shoulder heights. Cache a small
// contact set per geometry. Only a knockdown needs upper-body samples.
function support(mesh, id) {
  const style = mesh.userData.fightStyle ?? id - 4
  const cache = contacts.get(mesh.geometry) || new Map()
  if (cache.has(style)) return cache.get(style)
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes
  const geometry = new BufferGeometry()
  for (const [key, attribute] of Object.entries(mesh.geometry.attributes))
    geometry.setAttribute(key, attribute)
  geometry.setIndex(mesh.geometry.index)
  const range = style === 1 ? [13140, 47307, 12456, 13140] : style === 2 ? null : gear[id]
  const skip = new Set()
  if (range && range[0] === position.count && range[1] === geometry.index?.count) {
    const indices = geometry.index.array
    const filtered = []
    let valid = true
    for (let i = range[2]; i < range[3]; i++) {
      const joint = mesh.skeleton.bones[skinIndex.getX(i)].name
      if (!/Hand|ForeArm|^Spine$/.test(joint) || skinWeight.getX(i) !== 1) {
        valid = false
        break
      }
      skip.add(i)
    }
    for (let i = 0; valid && i < indices.length; i += 3) {
      const a = skip.has(indices[i]),
        b = skip.has(indices[i + 1]),
        c = skip.has(indices[i + 2])
      if (a !== b || a !== c) {
        valid = false
        break
      }
      if (!a) filtered.push(indices[i], indices[i + 1], indices[i + 2])
    }
    if (valid) {
      geometry.setIndex(filtered)
    } else skip.clear()
  }
  closeHands(mesh, geometry, skip)
  const groups = mesh.skeleton.bones.map(() => new Map())
  const directions = []
  for (let x = -1; x <= 1; x++)
    for (let y = -1; y <= 1; y++)
      for (let z = -1; z <= 1; z++) if (x || y || z) directions.push(new V(x, y, z))
  const v = new V()
  for (let i = 0; i < position.count; i++) {
    if (skip.has(i)) continue
    let top = 0
    for (let j = 1; j < 4; j++) if (skinWeight.getComponent(i, j) > skinWeight.getComponent(i, top)) top = j
    const group = groups[skinIndex.getComponent(i, top)]
    v.fromBufferAttribute(geometry.attributes.position, i)
    for (let d = 0; d < directions.length; d++) {
      const score = v.dot(directions[d])
      const best = group.get(d)
      if (!best) group.set(d, { i, score })
      else if (score > best.score) {
        best.score = score
        best.i = i
      }
    }
  }
  const all = new Set(),
    feet = new Set()
  groups.forEach((group, j) => {
    const ground = /Foot|ToeBase/.test(mesh.skeleton.bones[j].name)
    for (const { i } of group.values()) {
      all.add(i)
      if (ground) feet.add(i)
    }
  })
  const set = { geometry, all: [...all], feet: [...feet] }
  cache.set(style, set)
  contacts.set(mesh.geometry, cache)
  return set
}

export function rivalPose(root, body, id) {
  const list = [],
    bones = {}
  let skin
  const attached = []
  body.traverse((o) => {
    if (o.isMesh && !o.isSkinnedMesh && o.parent.isBone) attached.push(o)
    if (o.isSkinnedMesh && !o.name.endsWith('LOD1')) skin = o
    if (!o.isBone) return
    const node = {
      o,
      parent: bones[o.parent.name],
      rest: o.quaternion.clone(),
      saved: new Q(),
      p: new V(),
      q: new Q(),
    }
    list.push(node)
    bones[o.name] = node
  })
  const hip = bones.Hips
  if (!skin || !hip || !bones.RightHand || !bones.LeftToeBase) return { restore() {}, update() {} }
  const height = hip.o.position.y
  const street = skin.geometry,
    groundTransform = new Matrix4()
  const relative = new Matrix4()
  let contact
  const originalPosition = body.position.clone(),
    previousHip = new V()
  const dir = new V(),
    pole = new V(),
    elbow = new V(),
    from = new V(),
    temp = new V()
  const inv = new Q(),
    rot = new Q(),
    swing = new Q(),
    euler = new Euler()
  function refresh(b) {
    b.p.copy(b.o.position).multiplyScalar(1 / height)
    b.q.copy(b.o.quaternion)
    if (b.parent) {
      b.p.applyQuaternion(b.parent.q).add(b.parent.p)
      b.q.premultiply(b.parent.q)
    }
  }
  for (const b of list) refresh(b)
  const sides = ['Left', 'Right'].map((name, i) => {
    const joint = (suffix) => bones[name + suffix]
    const ankle = joint('Foot')
    return {
      sign: i ? -1 : 1,
      arm: joint('Arm'),
      forearm: joint('ForeArm'),
      hand: joint('Hand'),
      thigh: joint('UpLeg'),
      shin: joint('Leg'),
      ankle,
      toe: joint('ToeBase'),
      neutral: ankle.q.clone(),
      sole: ankle.p.y,
      shoulder: joint('Shoulder'),
    }
  })
  function orient(b, absolute) {
    inv.copy(b.parent.q).invert()
    b.o.quaternion.copy(absolute).premultiply(inv).normalize()
    refresh(b)
  }
  function bend(b, pitch, yaw, roll) {
    refresh(b)
    rot.setFromEuler(euler.set(pitch, yaw, roll, 'YXZ')).multiply(b.q)
    orient(b, rot)
  }
  function aim(b, tip, axis) {
    from.copy(tip.o.position).normalize().applyQuaternion(b.q)
    swing.setFromUnitVectors(from, axis).multiply(b.q)
    orient(b, swing)
  }
  // Analytic two-link IK in units of neutral hip height. The reach limit
  // keeps elbows and knees bent through full extension on every body size.
  function reach(a, b, c, x, y, z, px, py, pz) {
    refresh(a)
    const u = b.o.position.length() / height,
      v = c.o.position.length() / height
    dir.set(x, y, z).sub(a.p)
    const r = Math.max(Math.abs(u - v) + 0.009, Math.min(u + v - 0.003, dir.length()))
    dir.normalize()
    const along = (u * u + r * r - v * v) / (2 * r)
    pole.set(px, py, pz).addScaledVector(dir, -pole.dot(dir)).normalize()
    elbow
      .copy(dir)
      .multiplyScalar(along)
      .addScaledVector(pole, Math.sqrt(Math.max(0, u * u - along * along)))
    dir.multiplyScalar(r).sub(elbow).normalize()
    aim(a, b, elbow.normalize())
    refresh(b)
    aim(b, c, dir)
    refresh(c)
  }
  function seat(down, air) {
    root.updateMatrixWorld(true)
    relative.copy(root.matrixWorld).invert()
    groundTransform.copy(relative).multiply(skin.matrixWorld)
    let min = Infinity
    for (const i of down ? contact.all : contact.feet) {
      skin.getVertexPosition(i, temp).applyMatrix4(groundTransform)
      min = Math.min(min, temp.y)
    }
    if (down)
      for (const piece of attached) {
        groundTransform.copy(relative).multiply(piece.matrixWorld)
        const p = piece.geometry.attributes.position
        for (let i = 0; i < p.count; i++) {
          temp.fromBufferAttribute(p, i).applyMatrix4(groundTransform)
          min = Math.min(min, temp.y)
        }
      }
    if (Number.isFinite(min))
      body.position.y += air ? Math.max(0, 0.004 - min - air / root.scale.y) : (down ? 0.014 : 0.005) - min
  }
  // Ease the authored fall in over the descending arc.
  function collapse(f, weight, lift) {
    if (weight < 1) {
      for (const b of list) b.o.quaternion.slerp(b.saved, weight)
      hip.o.position.lerp(previousHip, weight)
    }
    seat(true, lift)
  }
  let stored = false,
    foe = null,
    t = 0,
    step = 0,
    move = 0,
    lastX = 0,
    lastZ = 0,
    previousLift = 0,
    landing = 1,
    shield = 0
  function restore() {
    if (!stored) return
    for (const b of list) b.o.quaternion.copy(b.saved)
    hip.o.position.copy(previousHip)
    body.position.copy(originalPosition)
    skin.geometry = street
    stored = false
  }
  function update(f, dt) {
    // Non-combat portraits and film extras use the original animation only.
    if (!f || !Number.isFinite(f.hp)) return
    contact ??= support(skin, id)
    skin.geometry = contact.geometry
    for (const b of list) b.saved.copy(b.o.quaternion)
    previousHip.copy(hip.o.position)
    stored = true
    const style = styles[skin.userData.fightStyle ?? f.style] || styles[id - 4]
    const [lead, width, gap, twist, bounce, handHeight] = style
    const delta = Math.min(0.1, Math.max(0, dt))
    const lift = Math.max(0, f.y || 0)
    if (foe !== f) {
      foe = f
      t = id * 1.78 + (f.id || 0) * 0.91
      step = id * 0.64
      move = f.moving ? 1 : 0
      landing = 1
      shield = f.guard ? 1 : 0
      lastX = f.x || 0
      lastZ = f.z || 0
      previousLift = lift
    }
    t += delta * (f.chief ? 3.3 : 4.1)
    if (previousLift > 0 && lift === 0) landing = 0
    previousLift = lift
    landing += delta
    const settle = Math.sin(Math.PI * clamp(landing / 0.24))
    const fall = f.hp > 0 ? 0 : lift > 0 ? smooth(0, 4, -(f.vy || 0)) : 1
    if (fall >= 1) return collapse(f, 1, lift)
    const kind = f.attackKind || 'jab',
      wind = Math.max(0, f.wind || 0),
      rest = Math.max(0, f.rest || 0)
    const slam = kind === 'slam',
      rush = kind === 'rush',
      sweep = kind === 'sweep',
      feint = kind === 'feint'
    const restTime = slam || sweep ? 0.78 : 0.55
    const elapsed = wind ? -wind : rest ? restTime - rest : 2
    const warning = wind ? 1 - clamp(wind / Math.max(0.01, f.total || 0.75)) : 0
    const recoil = smooth(0, 0.13, f.hit || 0)
    const stun = smooth(0, 0.19, f.stun || 0) * (1 - recoil)
    const floating = smooth(0, 0.24, lift)
    shield += ((f.guard ? 1 : 0) - shield) * (1 - Math.exp(-delta * 23))
    const guard = shield
    const active = (1 - recoil) * (1 - stun) * (1 - floating) * (1 - guard)
    const release = smooth(slam ? -0.156 : -0.106, 0.018, elapsed)
    const prep = active * (wind ? smooth(0.03, 0.7, warning) : 1) * (1 - release)
    const impact = active * release * (1 - smooth(0.072, slam || sweep ? 0.46 : 0.31, elapsed))
    body.position.z += impact * (slam || sweep ? 0.085 : rush ? 0.243 : 0.21)
    const fake = feint ? Math.sin(Math.PI * clamp(warning / 0.58)) * prep : 0
    const travel = Math.hypot((f.x || 0) - lastX, (f.z || 0) - lastZ)
    lastX = f.x || 0
    lastZ = f.z || 0
    const target =
      (f.moving || (rush && travel > 0.005)) && (!wind || rush) && !rest && !lift && !stun ? 1 : 0
    move += (target - move) * (1 - Math.exp(-delta * 15))
    step += move * (travel > 0.001 && travel < 0.6 ? Math.min(0.78, travel * 5.8) : delta * 8.7)
    const bob = bounce * Math.sin(2 * t)
    const dip =
      0.054 +
      0.046 * guard +
      0.127 * stun +
      0.117 * settle +
      0.016 * move * Math.abs(Math.sin(step)) +
      prep * (slam ? 0.068 : rush ? 0.175 : sweep ? 0.156 : 0.064) +
      impact * (slam ? 0.245 : sweep ? 0.118 : 0.065)
    const push =
      (rush ? 0.235 : sweep ? 0.036 : 0.143) * impact -
      prep * (rush ? 0.113 : 0.081) -
      recoil * 0.077 +
      fake * 0.102
    const lean =
      0.073 +
      guard * 0.17 +
      0.36 * stun -
      0.206 * recoil -
      0.33 * floating +
      0.25 * settle +
      prep * (slam ? -0.14 : rush ? 0.326 : sweep ? 0.205 : -0.061) +
      impact * (slam ? 0.57 : sweep ? -0.266 : rush ? 0.31 : 0.18)
    const rotation =
      -lead *
      (twist * 0.62 +
        impact * (slam ? 0.06 : sweep ? 0.83 : 0.426) -
        prep * (slam ? 0.05 : 0.73) +
        fake * 0.29)
    const bank =
      lead *
      (0.05 * Math.sin(t) +
        0.15 * stun +
        0.16 * recoil -
        (feint ? 0.34 : 0.12) * prep +
        0.12 * floating +
        (sweep ? 0.25 : 0) * impact)
    const base = 0.38 + 0.28 * recoil + 0.14 * move
    // Stabilize the global translation, retaining the original spinal,
    // clavicle and head animation. The simulation owns yaw and displacement.
    hip.o.position.set(
      height * (0.023 * Math.sin(t) + 0.032 * move * Math.sin(step) - 0.068 * bank),
      height * (1 - dip + bob + 0.031 * floating),
      height * (push - 0.021),
    )
    hip.o.quaternion.copy(hip.rest).slerp(hip.saved, 0.24)
    refresh(hip)
    for (const b of [bones.Spine02, bones.Spine01, bones.Spine, bones.neck, bones.Head]) {
      b.o.quaternion.copy(b.rest).slerp(b.saved, base)
    }
    bend(bones.Spine02, lean * 0.47, rotation * 0.42, bank * 0.6)
    bend(bones.Spine01, lean * 0.36, rotation * 0.39, bank * 0.3)
    bend(bones.Spine, lean * 0.17, rotation * 0.19, bank * 0.1)
    bend(bones.neck, -lean * 0.4 + 0.15 * stun, -rotation * 0.56, -bank * 0.17)
    bend(bones.Head, -lean * 0.29 + 0.105 * guard - 0.09 * recoil, -rotation * 0.33, bank * 0.23)
    for (const limb of sides) {
      const { sign: d, shoulder, arm, forearm, hand, thigh, shin, ankle, toe } = limb
      const front = d === lead
      shoulder.o.quaternion.copy(shoulder.rest).slerp(shoulder.saved, 0.42)
      refresh(shoulder)
      for (const b of [arm, forearm, hand, thigh, shin, toe]) b.o.quaternion.copy(b.rest)
      const stride = d * Math.cos(step),
        liftLeg = Math.max(0, -d * Math.sin(step))
      let x = width,
        y = limb.sole,
        z = (front ? gap : -gap) - 0.056
      x = mix(x, 0.144 + 0.051 * guard, move)
      y += move * 0.121 * liftLeg * liftLeg
      z = mix(z, 0.254 * stride - 0.048, move)
      if (front) z += impact * 0.116 - prep * 0.044
      else z -= prep * 0.071
      if (sweep && front) {
        x += 0.282 * prep - 0.18 * impact
        y += 0.315 * prep + 0.238 * impact
        z += 0.6 * impact
      }
      x += floating * 0.061
      y += floating * (front ? 0.37 : 0.195)
      z = mix(z, front ? 0.275 : -0.36, floating)
      reach(thigh, shin, ankle, d * x, y, z, d * 0.23, 0.09, 1)
      orient(ankle, limb.neutral)
      bend(
        ankle,
        0.215 * move * liftLeg + 0.37 * floating + (front ? 0.074 : 0) * impact,
        d * (front ? 0.06 : 0.28),
        0,
      )
      // Alternate the lead and rear hand without reflecting the whole rig.
      let hx = d * (front ? 0.169 : 0.157),
        hy = (front ? 1.328 : 1.262) + handHeight - dip + bob,
        hz = (front ? 0.36 : 0.233) + push
      if (front) {
        hx += d * (0.198 * prep - 0.107 * impact - 0.088 * fake)
        hy += prep * (slam ? 0.364 : sweep ? 0.09 : 0.107) + impact * (slam ? -0.247 : sweep ? 0.086 : 0.053)
        hz +=
          prep * (slam ? -0.084 : rush ? -0.34 : -0.248) +
          impact * (slam ? 0.2 : sweep ? 0.017 : 0.448) +
          0.22 * fake
      } else {
        hx += d * (0.135 * prep + 0.066 * impact)
        hy += 0.082 * prep - 0.117 * impact
        hz += 0.137 * prep - 0.136 * impact
      }
      if (slam) {
        hx = mix(hx, d * 0.175, prep + impact)
        hy = mix(hy, 1.823, prep)
        hy = mix(hy, 0.838, impact)
        hz = mix(hz, 0.202, prep)
        hz = mix(hz, 0.712, impact)
      }
      hx = mix(hx, d * 0.134, guard)
      hy = mix(hy, 1.299, guard)
      hz = mix(hz, 0.34, guard)
      hx = mix(hx, d * 0.37, stun)
      hy = mix(hy, 0.873, stun)
      hz = mix(hz, 0.277, stun)
      const flail = Math.max(recoil, floating)
      hx = mix(hx, d * (0.421 + 0.109 * floating), flail)
      hy = mix(hy, 1.363 + d * 0.109 + floating * (0.15 * smooth(-3, 3, f.vy || 0) - 0.093), flail)
      hz = mix(hz, -0.033 - 0.163 * floating, flail)
      reach(arm, forearm, hand, hx, hy, hz, d * 0.56, -1, -0.57)
      hand.o.quaternion.slerp(hand.saved, 0.16)
    }
    if (fall > 0) collapse(f, fall, lift)
    else seat(false, lift)
  }
  return { restore, update }
}
