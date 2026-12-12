import * as T from '../vendor/three.js'
import { altitude, lookouts } from './terrain.js'
import { mass } from './trail-valley.js'
import { bloomTexture } from './harbor.js'
import { glideGrip } from './movement.js'

// Double-layer pennants with a stitched leading band. The pinned edge shares
// the post transform, the free edge follows the same breeze as the meadow.
function pennants(poles, fields, shade) {
  const positions = [],
    colors = [],
    faces = [],
    weights = []
  const ink = new T.Color()
  for (const q of lookouts)
    for (const side of [-1, 1]) {
      const x = q.x + 2.43 * side,
        z = q.z
      const y = altitude(x, z)
      shade(x, z, 0.96, 0.79)
      poles.push(
        [x, y + 1.59, z, 0.069, 3.7, 0.069, '#694d38'],
        [x, y + 0.21, z, 0.12, 0.64, 0.12, '#253945'],
        [x, y + 0.49, z, 0.13, 0.05, 0.13, '#cca061'],
        [x, y + 3.37, z, 0.105, 0.13, 0.105, '#dfac58'],
        [x, y + 2.71, z, 0.094, 0.08, 0.094, '#d6b27c'],
      )
      fields.push([x, y + 3.49, z, 0.087, 0.136, 0.087, '#fff1ae'])
      const columns = 16
      for (let j = 0; j < columns; j++) {
        const color = j === 0 ? '#712b28' : j === 2 || j === 3 ? '#f9dc91' : '#e64c20'
        for (const edge of [j, j + 1]) {
          const u = edge / columns
          for (const v of [-1, 0, 1]) {
            const cut = v === 0 ? 0.22 * u ** 5 : 0
            positions.push(
              x + side * (0.055 + u * 1.17 - cut),
              y + 3.048 + v * (0.28 - 0.081 * u) - 0.14 * u,
              z,
            )
            ink.set(color).multiplyScalar(v > 0 ? 1.3 : 0.83)
            colors.push(ink.r, ink.g, ink.b)
            weights.push(u)
          }
        }
        const k = positions.length / 3 - 6
        faces.push(k, k + 3, k + 1, k + 1, k + 3, k + 4, k + 1, k + 4, k + 2, k + 2, k + 4, k + 5)
      }
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setAttribute('weight', new T.Float32BufferAttribute(weights, 1))
  g.setIndex(faces)
  g.computeVertexNormals()
  return g
}

function markers() {
  const g = new T.BufferGeometry()
  const p = [],
    c = []
  const top = [0, 0.7, 0],
    mid = [0, -0.59, 0],
    low = [0, -4.2, 0]
  for (let j = 0; j < 6; j++) {
    const v = (i, r) => [r * Math.cos((i * Math.PI) / 3), 0, r * Math.sin((i * Math.PI) / 3)]
    p.push(
      ...top,
      ...v(j, 0.37),
      ...v(j + 1, 0.37),
      ...mid,
      ...v(j, 0.37),
      ...v(j + 1, 0.37),
      ...low,
      ...v(j, 0.061),
      ...v(j + 1, 0.061),
    )
    c.push(
      1,
      0.94,
      0.52,
      0.95,
      0.61,
      0.16,
      1,
      0.75,
      0.13,
      0.27,
      0.73,
      0.87,
      0.99,
      0.68,
      0.27,
      0.92,
      0.44,
      0.1,
      0.08,
      0.4,
      0.6,
      0.36,
      0.89,
      1,
      0.36,
      0.89,
      1,
    )
  }
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3))
  return new T.InstancedMesh(
    g,
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    lookouts.length,
  )
}

export function signals(shade, time) {
  const group = new T.Group(),
    poles = [],
    fields = []
  const flags = new T.Mesh(
    pennants(poles, fields, shade),
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: 0x54260c }),
  )
  flags.material.onBeforeCompile = (shader) => {
    shader.uniforms.wind = time
    shader.vertexShader =
      'uniform float wind; attribute float weight;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      float phase=position.x*.72+position.z*.52+wind*3.63-weight*6.8;
      transformed.z+=.165*weight*sin(phase);
      transformed.y+=.114*weight*sin(phase*.73)+.04*sin(phase*1.35)*weight;
      vColor.rgb*=.85+.23*cos(phase);
    `,
      )
  }
  const beacon = new T.Group(),
    distant = markers()
  const gold = new T.Mesh(
    new T.TorusGeometry(1.32, 0.053, 8, 80),
    new T.MeshBasicMaterial({ color: 0xffb629 }),
  )
  const halo = new T.Mesh(
    new T.RingGeometry(1.4, 1.43, 80),
    new T.MeshBasicMaterial({ color: 0xffed9c, side: T.DoubleSide }),
  )
  const sweep = new T.Mesh(
    new T.TorusGeometry(1.32, 0.064, 6, 30, Math.PI * 0.54),
    new T.MeshBasicMaterial({ color: 0xfffacd }),
  )
  const ticks = []
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    ticks.push([
      Math.cos(a) * 1.46,
      Math.sin(a) * 1.46,
      0,
      i % 3 === 0 ? 0.29 : 0.085,
      0.043,
      0.041,
      '#fff3b6',
      0,
      0,
      a,
    ])
  }
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: bloomTexture(),
      color: 0xffbd56,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      opacity: 0.37,
    }),
  )
  glow.scale.set(5, 5, 1)
  beacon.add(gold, halo, sweep, glow, mass(new T.BoxGeometry(), ticks, true))
  const posts = new T.Group()
  posts.add(
    flags,
    mass(new T.CylinderGeometry(1, 1, 1, 9), poles),
    mass(new T.SphereGeometry(1, 8, 5), fields, true),
  )
  group.add(posts, beacon, distant)
  const o = new T.Object3D()
  function update(s, target, theta, t) {
    beacon.visible = !!target
    if (target) {
      beacon.position.set(target.x, altitude(target.x, target.z) + 1.59, target.z)
      beacon.rotation.y = -theta
      sweep.rotation.z = t * 1.3 + 0.42
      glow.material.opacity = 0.33 + 0.075 * Math.cos(t * 2.57)
    }
    distant.visible = !!s.roam
    if (!s.roam) return
    let count = 0
    for (const q of lookouts) {
      if (q === target || s.save.lookouts.includes(q.id)) continue
      o.position.set(q.x, altitude(q.x, q.z) + 4.7 + 0.1 * Math.sin(t * 2 + q.id), q.z)
      o.rotation.y = t * 0.77
      o.updateMatrix()
      distant.setMatrixAt(count++, o.matrix)
    }
    distant.count = count
    distant.instanceMatrix.needsUpdate = true
    // The active subset changes as signals are discovered.
    distant.frustumCulled = false
  }
  return { group, posts, update }
}

// Cambered parafoil, sewn panel seams and thin load lines.
export function glider() {
  const group = new T.Group(),
    p = [],
    c = [],
    ids = [],
    lines = []
  group.visible = false
  const tone = new T.Color()
  function wing(u, v) {
    return [u * 1.83, 1.04 - u * u * 0.54 - 0.12 * v * v, -0.26 * u * u + v * (0.65 - 0.33 * Math.abs(u))]
  }
  for (let i = 0; i < 24; i++) {
    const u = (i - 12) / 12
    tone.set(
      Math.abs(u + 0.04) > 0.85 || i === 11 || i === 12
        ? '#df5c23'
        : i % 6 === 0
          ? '#ffdc8a'
          : i % 2
            ? '#137585'
            : '#2199a5',
    )
    const k = p.length / 3
    for (let j = 0; j <= 5; j++)
      for (const e of [u, u + 1 / 12]) {
        const v = j / 2.5 - 1
        p.push(...wing(e, v))
        c.push(tone.r, tone.g, tone.b)
        const n = k + j * 2
        if (j && e === u) ids.push(n - 2, n, n - 1, n - 1, n, n + 1)
      }
    if (i % 4 === 2)
      for (const side of [-1, 1])
        lines.push(
          ...wing(u, side * 0.81),
          Math.sign(u) * glideGrip.side,
          0,
          -glideGrip.forward + side * 0.079,
        )
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3))
  g.setIndex(ids)
  g.computeVertexNormals()
  const rig = new T.BufferGeometry()
  rig.setAttribute('position', new T.Float32BufferAttribute(lines, 3))
  const fabric = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
  fabric.castShadow = true
  const grips = []
  for (const d of [-1, 1]) {
    grips.push(
      [d * glideGrip.side, 0, -glideGrip.forward, 0.029, 0.19, 0.029, '#253248', Math.PI / 2],
      [d * glideGrip.side, 0, -glideGrip.forward + 0.085, 0.036, 0.038, 0.036, '#ff8f22', Math.PI / 2],
    )
  }
  group.add(
    fabric,
    new T.LineSegments(rig, new T.MeshBasicMaterial({ color: 0x172537 })),
    mass(new T.CylinderGeometry(1, 1, 1, 8), grips),
  )
  return group
}

export function fitGlider(gear, human, yaw, t) {
  gear.position.copy(human.position)
  gear.position.y += glideGrip.height * human.scale.y
  gear.scale.copy(human.scale)
  gear.rotation.set(0, -yaw, 0.032 * Math.sin(t * 2.4), 'YXZ')
}
