// Five shopkeepers, one skinned draw and one contact shadow each. Measurements
// below are in centimetres on the bind pose. The public root is in game metres.
import * as T from '../vendor/three.js'

const ink = 0x172133,
  boot = 0x392c2a,
  ivory = 0xffedca,
  white = 0xfff9e5,
  gold = 0xffb331
const teal = 0x1eacac,
  scarlet = 0xdf3d34,
  navy = 0x233959,
  rubber = 0x141c25
const neighbors = [
  // name, skin, hair, coat, trousers, boot, shoulder half-width
  ['Iris Bell', 0x975138, 0x251823, 0xffdfb9, 0x344965, 0xa8502e, 19.5],
  ['Kit', 0xeaa574, 0x1e2434, 0x158985, 0x344153, 0x293443, 20],
  ['Sol Vega', 0x713a2b, 0x211a25, 0xffbd17, 0x25354c, 0xf2a41c, 19],
  ['Wynn Park', 0xe4a581, 0xc1bec1, 0xc63039, 0x172641, 0x632533, 19.5],
  ['Rue Mercer', 0xbf7349, 0x4b2d27, 0xef691e, 0x424d51, 0x84462b, 23],
]
const { PI, sin, cos } = Math
const clamp = (v) => Math.min(1, Math.max(0, v))

// The builder packs clothes, tools, facial features and limbs directly into
// one indexed buffer. Halfway rings in sleeves and trousers flex at the joint.
function tailor() {
  const bones = [],
    parts = []
  function joint(parent, name, x, y, z = 0) {
    const bone = new T.Bone()
    bone.name = name
    const origin = parent?.anchor || [0, 0, 0]
    bone.position.set(x - origin[0], y - origin[1], z - origin[2]).multiplyScalar(0.01)
    parent?.bone.add(bone)
    bones.push(bone)
    return { bone, id: bones.length - 1, anchor: [x, y, z] }
  }
  function sew(bind, paint, geometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (rx) geometry.rotateX(rx)
    if (ry) geometry.rotateY(ry)
    if (rz) geometry.rotateZ(rz)
    geometry.translate(x, y, z)
    geometry.deleteAttribute('uv')
    const pos = geometry.attributes.position
    const color = new T.Color(paint)
    const rgb = new Float32Array(3 * pos.count)
    const joints = new Uint16Array(4 * pos.count)
    const weights = new Float32Array(4 * pos.count)
    const [a, b, low, high, c, start, end] = Array.isArray(bind) ? bind : [bind]
    geometry.computeBoundingBox()
    const { min, max } = geometry.boundingBox
    for (let i = 0; i < pos.count; i++) {
      const py = pos.getY(i)
      // Blend the upper thighs back into the anchored waistband during a run.
      const upper = c && py > start
      const u = upper ? clamp((py - start) / (end - start)) : b ? clamp((py - low) / (high - low)) : 0
      joints[4 * i] = upper ? b.id : a.id
      if (b) joints[4 * i + 1] = upper ? c.id : b.id
      weights[4 * i] = 1 - u
      weights[4 * i + 1] = u
      const shade = 0.75 + (0.25 * (py - min.y)) / Math.max(max.y - min.y, 0.001)
      rgb[i * 3] = color.r * shade
      rgb[i * 3 + 1] = color.g * shade
      rgb[i * 3 + 2] = color.b * shade
    }
    geometry.scale(0.01, 0.01, 0.01)
    geometry.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    geometry.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints, 4))
    geometry.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
    parts.push(geometry)
  }
  function oval(b, c, x, y, z, w, h, d, rz = 0, n = 10) {
    sew(b, c, new T.SphereGeometry(1, n, Math.max(5, Math.round(n * 0.63))).scale(w, h, d), x, y, z, 0, 0, rz)
  }
  function panel(b, c, x, y, z, w, h, d, rz = 0, rx = 0, ry = 0) {
    sew(b, c, new T.BoxGeometry(w, h, d), x, y, z, rx, ry, rz)
  }
  function cord(b, c, r, points) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    sew(b, c, new T.TubeGeometry(path, Math.max(5, points.length * 2), r, 5))
  }
  function ring(b, c, x, y, z, r, t) {
    sew(b, c, new T.TorusGeometry(r, t, 5, 16), x, y, z)
  }
  function cut(b, c, x, z, rows, n = 12) {
    const xyz = [],
      index = []
    for (let j = 0; j < rows.length; j++) {
      const [y, w, d, offset = 0, side = 0] = rows[j]
      for (let i = 0; i < n; i++) {
        const t = (i * 2 * PI) / n
        xyz.push(x + side + w * sin(t), y, z + offset + d * cos(t))
        if (j) {
          const a = (j - 1) * n + i,
            q = (j - 1) * n + ((i + 1) % n)
          index.push(a, q, q + n, a, q + n, a + n)
        }
      }
    }
    // Give the caps their own normals so reflective cuffs stay crisp.
    const base = rows.length * n,
      top = base + n
    xyz.push(...xyz.slice(0, n * 3), ...xyz.slice(-n * 3))
    for (let i = 1; i < n - 1; i++) index.push(base, base + i + 1, base + i, top, top + i, top + i + 1)
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    g.setIndex(index)
    g.computeVertexNormals()
    sew(b, c, g)
  }
  function finish() {
    const geometry = T.mergeGeometries(parts)
    for (const p of parts) p.dispose()
    const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.81 })
    // A camera-side bounce keeps expressions readable under the awnings.
    // It affects this figure alone, without extra scene lights or shadow maps.
    const portraitLight = { value: 0 }
    material.userData.portraitLight = portraitLight
    material.onBeforeCompile = (shader) => {
      shader.uniforms.portraitLight = portraitLight
      shader.fragmentShader =
        'uniform float portraitLight;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
          float fill = max(dot(normal,normalize(vec3(-.54,.62,.67))),0.);
          float edge = pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
          outgoingLight += portraitLight * (
            diffuseColor.rgb * (vec3(.5,.44,.39)*fill+.075) +
            vec3(.16,.195,.24)*edge*max(-normal.x,0.)
          );
          #include <opaque_fragment>
        `,
        )
    }
    material.customProgramCacheKey = () => 'shopkeeper-fill-1'
    const figure = new T.SkinnedMesh(geometry, material)
    figure.add(bones[0])
    figure.bind(new T.Skeleton(bones))
    figure.castShadow = figure.receiveShadow = true
    geometry.computeBoundingSphere()
    figure.boundingSphere = geometry.boundingSphere.clone()
    figure.boundingSphere.radius = 1.27
    return figure
  }
  return { joint, oval, cut, panel, cord, ring, sew, finish }
}

function portrait(index, kit, torso, costume) {
  const { joint, oval, cut, panel, cord, ring } = kit
  const [, skin, hair] = costume?.colors || neighbors[index]
  const head = joint(torso, 'Head', 0, 151)
  const eyes = joint(head, 'Eyes', 0, 162)
  const brow = joint(head, 'Brows', 0, 166)
  const lips = joint(head, 'Lower lip', 0, 154.8, 10)
  const tint = new T.Color(skin).multiplyScalar(0.66)
  const mouth = index === 3 ? 0x9f303e : 0x582627
  const ears = index === 4 ? 10.8 : 10.1
  cut(torso, skin, 0, -0.8, [
    [142, 5.6, 5.7],
    [148, 4.9, 5.2],
    [155, 5.2, 5.2],
  ])
  cut(
    head,
    skin,
    0,
    0,
    [
      [149.5, 3.6, 4.7, 3.9],
      [150.6, 5.7, 7.2, 2.7],
      [153.5, 7.8, 9, 1.5],
      [158, 9.6, 10.1, 0.6],
      [161, 10.1, 10.2, 0.35],
      [165, 10.1, 10.65, 0.05],
      [169.5, 10.1, 10.4],
      [173, 8.7, 9.2],
      [175.8, 5.4, 6],
      [176.8, 1.5, 1.5],
    ],
    24,
  )
  for (const s of [-1, 1]) {
    oval(head, skin, s * ears, 159.4, 0, 1.55, 2.55, 1.42, s * -0.11)
    oval(head, tint, s * ears, 159.2, 1.1, 0.75, 1.41, 0.45)
    if (index === 0 || index === 3)
      ring(head, gold, s * (ears + 0.4), 156.52, 1, index === 0 ? 1.65 : 0.84, 0.24)
    // The outer corners wrap round the temples, sharing the eyelids' tangent.
    kit.sew(
      eyes,
      ivory,
      new T.SphereGeometry(1, 14, 9).scale(2.22, 1.38, 0.81),
      s * 4.14,
      162.1,
      9.56,
      0,
      s * 0.405,
    )
    oval(eyes, 0x271b21, s * 4.03, 162.08, 10.31, 1.07, 1.12, 0.44)
    oval(eyes, white, s * 4.03 - 0.32, 162.5, 10.73, 0.25, 0.25, 0.13, 0, 7)
    cord(eyes, hair, 0.16, [
      [s * 2.21, 162.48, 10.19],
      [s * 3.19, 163.22, 10.19],
      [s * 4.18, 163.54, 9.78],
      [s * 5.43, 163.25, 9.04],
      [s * 6.39, 162.26, 8.62],
    ])
    cord(brow, index === 3 ? 0x583641 : hair, index === 4 ? 0.65 : 0.44, [
      [s * 2.31, 165.24, 10.51],
      [s * 4.66, 165.7, 9.62],
      [s * 6.86, 164.99, 7.92],
    ])
  }
  if (index !== 1) {
    cut(
      head,
      skin,
      0,
      10,
      [
        [157.76, 0.64, 0.81, 1],
        [158.24, index === 4 ? 1.88 : 1.54, 1.29, 1],
        [158.91, 1.28, 1.37, 1.1],
        [160.04, 0.96, 1.13, 0.63],
        [162.44, 0.81, 0.99],
      ],
      10,
    )
    cord(head, mouth, 0.25, [
      [-3.1, 155.43, 9.89],
      [0, 154.58, 10.59],
      [3.1, 155.43, 9.89],
    ])
    oval(lips, mouth, 0, 154.47, 10.39, 2.11, 0.31, 0.28)
  }
  // Each silhouette stays identifiable when the camera is across the street.
  if (costume) {
    costume.head(kit, head)
  } else if (index === 0) {
    oval(head, hair, 0, 169.65, -2.1, 11.13, 9.14, 11.51, 0, 16)
    oval(head, 0xdd7c2d, 0, 174.37, -5.8, 10.7, 4.69, 9)
    for (let i = 0; i < 10; i++) {
      const t = (i * 2 * PI) / 10
      oval(head, hair, 8 * sin(t), 177.32 + (i % 3), -7 + 7 * cos(t), 5.5, 6, 5.6, 0, 8)
    }
    oval(head, hair, 0, 180.8, -7, 8, 4.92, 8)
    for (const s of [-1, 1]) {
      ring(head, gold, s * 4.65, 161.82, 10.99, 3.25, 0.29)
      cord(head, gold, 0.21, [
        [s * 7.8, 162, 10.9],
        [s * 10.6, 162, 5],
        [s * 10.49, 162, 0],
      ])
    }
    panel(head, gold, 0, 162, 11.2, 3.2, 0.46, 0.43)
  } else if (index === 1) {
    oval(head, hair, -0.23, 170.5, -0.9, 11.42, 8.36, 11.23, 0, 15)
    for (let i = -2; i <= 2; i++)
      oval(head, hair, 3.84 * i, 170.3 + 0.69 * i, 7.89 - 0.8 * i * i, 2.93, 5.7, 2.7, -0.61)
    oval(head, ink, 0, 154.86, 8.27, 8.86, 5.66, 5.61, 0, 18)
    for (const s of [-1, 1]) {
      cord(head, navy, 0.42, [
        [s * 6.3, 156, 10.2],
        [s * 9.3, 158, 5.8],
        [s * 10.5, 159, 0],
      ])
      oval(head, rubber, s * 11.17, 160, 0.09, 2.23, 5.21, 5.11)
      oval(head, teal, s * 12.35, 160, 0.09, 1.62, 3.7, 3.98)
    }
    for (let i = -1; i <= 1; i++)
      cord(head, 0x48727d, 0.28, [
        [-4.5, 154.8 + i * 1.49, 13.03],
        [0, 154.8 + i * 1.49, 13.87],
        [4.5, 154.8 + i * 1.49, 13.03],
      ])
    cord(head, navy, 1.06, [
      [-11.88, 162, 0],
      [-10.4, 174, 0],
      [0, 178, 0],
      [10.4, 174, 0],
      [11.88, 162, 0],
    ])
  } else if (index === 2) {
    cut(head, hair, 0, -1.15, [
      [166.9, 10.18, 10.2],
      [170.3, 10.8, 11.2],
      [174.9, 8.9, 8.7],
    ])
    cut(
      head,
      gold,
      0,
      -1,
      [
        [167.6, 11.1, 12],
        [169.6, 12, 14.2],
        [174, 10.7, 13],
        [178.1, 7, 9.3],
        [179.3, 2.7, 5.8],
      ],
      16,
    )
    for (let i = -1; i <= 1; i++)
      kit.sew(
        head,
        ink,
        new T.SphereGeometry(1, 10, 7).scale(1, 1.1, 4.3),
        i * 4.7,
        174.47,
        10.38 - 1.31 * i * i,
        0.81,
      )
    for (const s of [-1, 1])
      cord(head, navy, 0.51, [
        [s * 10.43, 169, 3.5],
        [s * 9.84, 159, 4.37],
        [s * 7.28, 151.2, 4.1],
        [0, 149.89, 6.5],
      ])
    oval(head, ink, 0, 168.05, 8.9, 11.28, 0.83, 7.1, 0, 14)
    panel(head, ivory, 0, 170.74, 12.94, 4.5, 1.33, 0.37)
  } else if (index === 3) {
    oval(head, hair, 0, 163.8, -5, 11.9, 15.15, 9.38, 0, 14)
    oval(head, hair, -2.9, 172.2, 5.2, 9.97, 5.32, 6.36, 0.29, 15)
    oval(head, hair, 6.3, 170.62, 4.3, 5.51, 5.81, 5.4, -0.73)
    for (const s of [-1, 1]) {
      oval(head, hair, s * 10.39, 164.72 - 1.77 * s, -1.5, 2.55, 9.1, 5.61, 0.093 * s)
      cord(head, 0x6d273a, 0.48, [
        [s * 1.5, 163, 11.18],
        [s * 5, 164.2, 10.53],
        [s * 8.61, 164.52, 8.55],
        [s * 10.5, 163.46, 4.3],
      ])
      cord(head, 0x6d273a, 0.24, [
        [s * 1.5, 163, 11.18],
        [s * 2.55, 160.04, 11.31],
        [s * 5.2, 159.6, 10.73],
        [s * 7.4, 160.8, 9.39],
        [s * 8.61, 164.5, 8.55],
      ])
    }
    panel(head, 0x6d273a, 0, 163.08, 11, 3.46, 0.6, 0.51)
  } else {
    oval(head, hair, 0, 158.94, -7.66, 10.17, 10.57, 5.48, 0, 16)
    for (const s of [-1, 1]) {
      oval(head, hair, s * 9.8, 162.72, -1, 1.91, 6.36, 4.45, -s * 0.057)
      ring(head, gold, s * 10.88, 156.52, 0.71, 1.11, 0.24)
    }
    for (let j = 0; j < 6; j++)
      oval(
        head,
        hair,
        8.92 + 0.54 * sin(j * 2),
        155.78 - j * 2.71,
        -6.44 + j * 1.27,
        2.89 - j * 0.15,
        2.68,
        2.47,
      )
    panel(head, gold, 9.08, 142.73, -0.12, 4.66, 1.66, 3.88)
    cut(
      head,
      navy,
      0,
      -0.22,
      [
        [166.5, 11, 11.55],
        [173.8, 11.59, 12.28],
        [178.9, 8.84, 10.17, -1.15],
        [181, 5.58, 6.75, -2.6],
      ],
      16,
    )
    cut(
      head,
      ink,
      0,
      0,
      [
        [167.21, 11.67, 11.83],
        [167.74, 12, 12.54],
        [172.35, 11.82, 12.53],
      ],
      16,
    )
    panel(head, gold, 0, 169.71, 12.44, 5.5, 3.15, 0.52)
  }
  return { head: head.bone, eyes: eyes.bone, brow: brow.bone, lips: lips.bone }
}

function uniform(index, kit, pelvis, torso, costume) {
  const { oval, cut, panel, cord, ring } = kit
  const [, , , cloth, pants, , span] = costume?.colors || neighbors[index]
  const body = [pelvis, torso, 90, 116]
  const hem = index === 4 ? 23 : index === 0 ? 18 : 20
  const waist = index === 3 ? 14 : index === 2 ? 16 : hem - 1
  const depth = index === 4 ? 16 : index === 2 ? 12.1 : 13
  cut(pelvis, pants, 0, -0.7, [
    [82, 12, 9],
    [87, 17, 10.8],
    [95, 16.3, 10.1],
    [101, 15, 9.65],
  ])
  cut(
    body,
    cloth,
    0,
    0,
    [
      [index === 4 ? 86 : 90, hem, depth + 0.55],
      [94, hem + 0.55, depth + 0.68],
      [98, hem, depth],
      [103, waist + 0.8, depth - 0.8],
      [110, waist, depth - 1.2],
      [116, waist + 0.5, depth - 0.5],
      [128, span, depth + 0.42],
      [136, span + 1, depth],
      [141, span - 1, depth - 1],
      [144.5, 11, 8.1, -0.5],
      [145.6, 6.4, 6.1, -1],
    ],
    16,
  )
  if (costume) {
    costume.jacket(kit, body, torso)
  } else if (index === 0) {
    const rust = 0xaf4327
    cut(
      body,
      rust,
      0,
      0,
      [
        [82.5, 22, 16.5],
        [92, 20, 14.91],
        [100, 18.95, 13.98],
        [105, 18.64, 13.55],
      ],
      16,
    )
    panel(body, rust, 0, 114.81, 13.14, 23.5, 28.43, 1.73, 0, -0.045)
    panel(body, 0x973023, 0, 99.72, 14.75, 20, 11.7, 1.68, 0, -0.09)
    panel(body, 0xd96532, 0, 105, 15.32, 20, 0.72, 0.74)
    cut(torso, 0xd78643, 0, -0.38, [
      [144.34, 7.28, 7.15],
      [146.42, 6.51, 6.32],
    ])
    for (const s of [-1, 1]) {
      cord(body, rust, 1.68, [
        [s * 9, 127, 13.1],
        [s * 9.55, 136.72, 12.28],
        [s * 9.16, 141.2, 10.17],
        [s * 9, 143.1, 6.2],
        [s * 8.8, 145.17, -2],
        [s * 9.26, 138, -10.9],
        [s * 11.3, 123, -10.67],
        [s * 8.4, 104, -11.58],
      ])
      oval(torso, gold, s * 8.85, 126, 14.04, 0.88, 0.87, 0.56)
      cord(body, 0xc8662b, 0.97, [
        [s * 8, 104, -11.61],
        [0, 102, -13.98],
        [s * 6.3, 94, -14.88],
      ])
      oval(body, gold, s * 9.24, 104.88, 15.59, 0.47, 0.47, 0.26)
    }
    for (let j = 0; j < 3; j++) panel(torso, [ivory, teal, gold][j], -7 + 3.2 * j, 116.3, 14.4, 2.3, 4, 0.5)
    panel(body, ink, 5.17, 108, 14.71, 1.86, 5.8, 0.96, -0.08)
  } else if (index === 1) {
    cut(torso, ink, 0, -1, [
      [141, 10, 9],
      [144.8, 9, 8.64],
      [147.4, 8.4, 7.5],
    ])
    cord(body, navy, 0.76, [
      [0, 94, 13.89],
      [0, 109, 11.96],
      [0, 127, 13.56],
      [0, 137, 13.46],
      [0, 141, 12.44],
      [0, 144, 9.13],
    ])
    panel(torso, ivory, 0, 136.6, 14.04, 1.62, 3.04, 1.16)
    for (const s of [-1, 1]) {
      panel(torso, 0x106a72, s * 9.35, 125, 12.2, 10.4, 9.3, 1.5, 0, 0, s * 0.36)
      panel(torso, ivory, s * 9.35, 129, 13.06, 10.86, 1.01, 0.96, 0, 0, s * 0.36)
    }
    cut(
      body,
      ink,
      0,
      0,
      [
        [89, 19.24, 13.97],
        [90, 20.42, 14.12],
        [95, 20.84, 14.12],
      ],
      16,
    )
    panel(torso, ink, 8.7, 125, 13.5, 7, 4, 1.1, 0, 0, 0.28)
    for (let j = -1; j <= 1; j++)
      panel(torso, teal, 8.62 + 1.63 * j, 125, 14.16 - j * 0.44, 0.88, 2.98 - Math.abs(j) * 1.39, 0.52)
  } else if (index === 2) {
    cut(torso, ink, 0, -1, [
      [142, 8, 8.3],
      [146.2, 7.7, 7],
    ])
    for (const [y, r, d] of [
      [113, 16.78, 11.68],
      [118, 17.58, 12.12],
      [134, 20.36, 12.63],
    ])
      cut(
        body,
        y === 118 ? ink : white,
        0,
        0,
        [
          [y, r, d],
          [y + 2.44, r + 0.36, d + 0.11],
        ],
        16,
      )
    panel(torso, ink, 0, 131.91, 12.42, 1.3, 22.62, 1.19, 0, -0.062)
    panel(torso, navy, 0, 120, -15, 32, 33, 12)
    panel(torso, 0xc55220, 0, 126, -21.5, 31.55, 15, 2)
    panel(torso, ivory, 0, 123, -22.82, 30, 2.15, 0.7)
    cord(body, navy, 2.2, [
      [10, 132, -11],
      [11.4, 142, -6.7],
      [12.1, 143.8, 3.8],
      [8.7, 136, 11.64],
      [-0.5, 124, 12.9],
      [-12.7, 107.6, 8.2],
      [-17, 104.73, -8.1],
    ])
    panel(torso, teal, 4.22, 129.92, 14.85, 4.36, 5.65, 1.57, -0.63)
    for (const s of [-1, 1]) {
      panel(torso, ink, s * 9.1, 120.2, -22.9, 2.08, 27.94, 0.97)
      panel(torso, gold, s * 9.1, 116.46, -23.52, 2.67, 3.87, 0.61)
    }
  } else if (index === 3) {
    cut(torso, navy, 0, 0, [
      [137.1, 9.34, 11.91],
      [143.04, 7.7, 9.34],
      [149, 6.38, 6.5],
    ])
    cut(
      torso,
      navy,
      0,
      0,
      [
        [121, 1.41, 13.57],
        [127, 3.8, 13.8],
        [137.5, 7.58, 13.38],
        [141.42, 8.74, 12.92],
        [144.55, 6.42, 9.65],
      ],
      12,
    )
    for (const s of [-1, 1]) {
      panel(torso, scarlet, 5.92 * s, 131.46, 12.68, 4.61, 25.76, 3.53, -s * 0.404, -0.098, s * 0.12)
      panel(body, 0x99273d, 9 * s, 102, 11.5, 11, 2, 1.4, s * 0.18, 0, s * 0.32)
    }
    panel(torso, gold, 9.5, 133.82, 14.07, 2.6, 2.6, 1.46, 0.785)
    cord(torso, 0xf36e54, 0.37, [
      [0, 143.31, -9.54],
      [0, 132, -13.7],
      [0, 116.6, -12.77],
    ])
    for (let j = 0; j < 3; j++) oval(body, gold, 1.5, 115 - j * 8, 13.45, 0.79, 0.79, 0.36)
  } else {
    cut(torso, 0x9e381b, 0, -1.1, [
      [140.89, 11.2, 10.3],
      [145.66, 11.19, 9.8],
      [149, 10.34, 8.33],
    ])
    for (const y of [93, 125]) {
      const r = y === 93 ? 23.92 : 23.68
      cut(
        body,
        ivory,
        0,
        0,
        [
          [y, r, 17.1],
          [y + 3.5, r, 17.14],
        ],
        16,
      )
    }
    panel(body, 0x823420, 0, 113.24, 15.7, 2.48, 53.5, 2.94)
    panel(torso, gold, 0, 136.8, 17.37, 1.83, 4.17, 0.79)
    panel(body, rubber, 0, 112, 17.41, 0.83, 50, 0.72)
    for (const s of [-1, 1]) {
      panel(body, 0xbe4318, s * 10.22, 106, 14.46, 13.47, 12, 3, 0, 0, s * 0.36)
      panel(body, 0x97371b, s * 10.22, 111.32, 15.69, 13.7, 2.54, 2.4, 0, 0, s * 0.36)
    }
    ring(torso, ink, -9.8, 133, 15.36, 3.13, 0.74)
    panel(torso, ivory, -9.8, 133, 15.5, 2.5, 2.5, 0.5, 0.785)
  }
}

function limb(index, kit, s, torso, pelvis, costume) {
  const { joint, oval, cut, panel, sew } = kit
  const [, skin, , cloth, pants, shoe, span] = costume?.colors || neighbors[index]
  const x = (span + 1.02) * s
  const shoulder = joint(torso, 'Shoulder ' + s, x, 137)
  const elbow = joint(shoulder, 'Elbow ' + s, x, 108)
  const wrist = joint(elbow, 'Wrist ' + s, x, 82)
  const sleeve = [elbow, shoulder, 101, 115]
  const w = index === 4 ? 8.41 : index === 3 ? 6.1 : 7.1
  const rolled = index === 0 || index === 2
  cut(sleeve, cloth, x, 0, [
    [rolled ? 113 : 82, w - 0.93, w - 0.5],
    [rolled ? 114 : 87, w - 0.5, w + 0.03],
    [rolled ? 115 : 105, w - 0.13, w - 0.1],
    [116, w, w],
    [124, w + 0.27, w + 0.61],
    [134, w + 0.33, w + 1.1],
    [138, w - 0.14, w + 0.7, 0, -s * 0.4],
    [141, w - 1.01, w - 0.72, 0, -s * 1.79],
    [142.6, w - 2.52, w - 2.63, 0, -s * 3.66],
    [143.3, 1.11, 1.35, 0, -s * 5.55],
  ])
  if (rolled) {
    cut(sleeve, skin, x, 0, [
      [80, 3.12, 3.7],
      [90, 3.7, 4],
      [100, 4.35, 5],
      [108, 4.36, 4.92],
      [115, 4.83, 5.22],
    ])
    cut(shoulder, costume?.trim ?? (index === 0 ? ivory : ink), x, 0, [
      [112, w + 0.07, w + 0.4],
      [116, w + 0.7, w + 0.77],
      [118, w + 0.1, w + 0.37],
    ])
    if (index === 2) {
      cut(elbow, ink, x, 0, [
        [83, 4.44, 4.52],
        [87, 4.32, 4.7],
      ])
      if (s > 0) panel(elbow, teal, x, 85, 4.42, 4, 3.02, 1)
    }
  } else {
    cut(elbow, index === 1 ? navy : index === 3 ? ivory : ink, x, 0, [
      [80.9, w - 0.82, w - 0.56],
      [85.33, w - 0.62, w + 0.1],
    ])
    if (index === 4)
      for (const y of [94, 126])
        cut(y === 94 ? elbow : shoulder, ivory, x, 0, [
          [y, w + 0.85, w + 1.4],
          [y + 3.55, w + 0.85, w + 1.4],
        ])
  }
  const glove = index === 2 ? ink : index === 4 ? boot : skin
  oval(wrist, glove, x, 77.9, 0, 3.24, 5.2, 4.42)
  for (let j = -1.5; j < 2; j++)
    oval(wrist, glove, x - 0.44 * s, 73.4, 1.8 * j, 1.86, 3.61 - Math.abs(j) * 0.64, 1.13, -s * 0.08, 7)
  oval(wrist, glove, x - 1.9 * s, 77.26, 3.7, 1.53, 3.4, 1.71, -s * 0.41)
  if (s < 0 && !costume) {
    if (index === 0) {
      sew(wrist, ivory, new T.CylinderGeometry(2.3, 2.3, 31, 12), x + 2.55, 76, 3, PI / 2)
      sew(wrist, teal, new T.CylinderGeometry(2.44, 2.44, 3, 12), x + 2.55, 76, 11, PI / 2)
    } else if (index === 1) {
      panel(wrist, ink, x + 2.1, 75.5, 2.1, 6, 5.8, 14)
      panel(wrist, teal, x + 2.1, 78.55, 5.11, 4, 1, 4.04)
      panel(wrist, rubber, x + 0.57, 75.5, 13, 0.76, 0.76, 9)
    } else if (index === 3) {
      panel(wrist, navy, x + 7.98, 75, -2, 17, 1.63, 24)
      panel(wrist, ivory, x + 7.98, 76, -2, 15, 0.57, 21.44)
      for (let j = 0; j < 3; j++)
        panel(wrist, [scarlet, teal, gold][j], x + 4.07 + 4 * j, 76.43, -8, 3.26, 0.44, 6.68)
    } else if (index === 4) {
      panel(wrist, ink, x, 61, 0, 11, 12.7, 25)
      panel(wrist, 0xd5551d, x, 66, 0, 11.76, 3.5, 25.5)
      for (const j of [-1, 1]) panel(wrist, boot, x, 70.1, 5 * j, 1.65, 8, 1.7)
      panel(wrist, rubber, x, 74, 0, 2, 2, 12)
    }
  }

  const dx = (index === 4 ? 10.12 : 9.1) * s
  const hip = joint(pelvis, 'Hip ' + s, dx, 90)
  const knee = joint(hip, 'Knee ' + s, dx, 48)
  const ankle = joint(knee, 'Ankle ' + s, dx, 8)
  const leg = [knee, hip, 40, 56, pelvis, 64, 89]
  const width = index === 4 ? 8.6 : index === 2 ? 6.44 : 7.5
  cut(leg, pants, dx, 0, [
    [15, width - 0.8, width + 0.03],
    [17, width - 0.41, width + 0.4],
    [21, width - 1.01, width],
    [34, width + 0.22, width + 0.45, -0.6],
    [42, width - 0.3, width - 0.46],
    [47, width, width + 0.32, 0.21],
    [51, width + 0.36, width + 0.35],
    [60, width + 1, width + 1.7],
    [74, width + 1.4, width + 2.8],
    [86, width + 1.44, width + 2.6],
    [91, width + 0.54, width + 1.81],
    [94, width - 0.6, width + 0.31],
  ])
  if (index === 4 || index === 1) panel(hip, ink, dx + s * 8.2, 67, 1.1, 4.31, 14, 12)
  if (index === 2) {
    cut(leg, ink, dx, 0, [
      [58, 8.56, 10],
      [79, 9.48, 11.17],
      [87, 9.14, 10.1],
      [91, 8.37, 9.81],
    ])
    cut(knee, ivory, dx, 0, [
      [13, 6.42, 6.97],
      [23, 6.83, 7.48],
    ])
  } else if (index !== 3) {
    cut(knee, pants, dx, 0, [
      [14, width + 0.6, width + 1.07],
      [18.55, width + 0.66, width + 1.09],
    ])
  }
  cut(ankle, shoe, dx, 0, [
    [2.49, 6.93, 13.88, 5],
    [5, 7.29, 13.78, 5],
    [8, 6.99, 12.2, 3.85],
    [11.2, 6.24, 7.15],
    [14.36, 5.36, 5.44],
    [18.33, 4.9, 5],
  ])
  cut(ankle, index === 1 || index === 2 ? ivory : rubber, dx, 0, [
    [0, 6.82, 13.83, 5],
    [1.14, 7.45, 14.33, 5],
    [3.52, 7.44, 14.25, 5],
  ])
  if (index !== 3)
    for (let j = -1; j <= 1; j++)
      panel(ankle, index === 4 ? gold : ivory, dx, 10.13 + j * 0.7, 9.11 - j * 2.15, 6.7, 0.73, 1)
  return {
    shoulder: shoulder.bone,
    elbow: elbow.bone,
    wrist: wrist.bone,
    hip: hip.bone,
    knee: knee.bone,
    ankle: ankle.bone,
    s,
  }
}

function contact() {
  const g = new T.CircleGeometry(1, 24)
  const rgba = new Float32Array(g.attributes.position.count * 4)
  rgba[3] = 0.72
  g.setAttribute('color', new T.Float32BufferAttribute(rgba, 4))
  const shadow = new T.Mesh(
    g,
    new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
  )
  shadow.position.set(0, 0.006, 0.026)
  shadow.rotation.x = -PI / 2
  shadow.scale.set(0.41, 0.34, 1)
  return shadow
}

export function makeNeighbor(index) {
  return makeWalker(index)
}

// Couriers share the skeleton, expressions and stride solver with shopkeepers.
// Their costumes supply independent head pieces, gear and paint.
export function makeWalker(index, costume) {
  const kit = tailor()
  const root = new T.Group()
  root.name = costume?.colors[0] || neighbors[index][0]
  const pelvis = kit.joint(null, 'Balance', 0, 90)
  const chest = kit.joint(pelvis, 'Spine', 0, 101)
  const face = portrait(index, kit, chest, costume)
  uniform(index, kit, pelvis, chest, costume)
  const limbs = [-1, 1].map((s) => limb(index, kit, s, chest, pelvis, costume))
  const model = kit.finish(),
    shadow = contact()
  root.add(model, shadow)
  let gait = 0,
    speaking = 0,
    scare = 0,
    phase = 0,
    look = 0,
    localTime = 0,
    mood = 1,
    greeting = 0
  function animate(
    dt,
    { moving = false, talking = false, panic = false, powered = true, time, turn = 0, speed = 0 } = {},
  ) {
    dt = Math.max(0, Math.min(dt, 0.1))
    localTime = Number.isFinite(time) ? time : localTime + dt
    const t = localTime + 1.781 * index
    const ease = 1 - Math.exp(-dt * 9)
    gait += (Number(Boolean(moving)) - gait) * ease
    if (talking && !panic) greeting += dt
    else greeting = 0
    speaking += (Number(talking && !panic) - speaking) * ease
    model.material.userData.portraitLight.value = talking ? 1 : 0
    scare += (Number(panic) - scare) * ease
    mood += (Number(powered) - mood) * ease
    look += (Math.max(-0.65, Math.min(0.65, turn || 0)) - look) * ease
    const running = Math.max(scare, clamp((speed - 1.9) / 2.64))
    phase += dt * (5.4 + 4.62 * running + (costume ? Math.min(2.7, 0.48 * speed) : 0)) * gait
    const bob = sin(phase * 2)
    const breath = sin(t * 2.41)
    const wait = (1 - gait) * (1 - speaking) * (1 - scare)
    const work = wait * clamp((sin(t * 0.86) + 0.32) * 0.92)
    const lean = wait * 0.036 * sin(t * 1.16)
    const dip = (3.1 + 1.25 * bob) * gait + running * (costume ? 6.21 : 3.9) + 0.29 + 0.24 * breath
    pelvis.bone.position.y = 0.9 - dip * 0.01
    pelvis.bone.rotation.y = sin(phase) * 0.046 * gait
    chest.bone.rotation.set(
      0.027 +
        0.017 * breath +
        running * 0.21 +
        scare * 0.08 +
        gait * 0.077 +
        work * 0.044 +
        (1 - mood) * 0.075,
      look * 0.31 - sin(phase) * 0.107 * gait,
      lean + gait * 0.039 * sin(phase),
    )
    const checkingWatch = index === 2
    face.head.rotation.set(
      -0.012 +
        0.036 * breath +
        work * (checkingWatch ? 0.36 : 0.24) +
        speaking * 0.077 * sin(t * 6.12) -
        scare * 0.22 +
        (1 - mood) * 0.09,
      look * 0.7 + wait * 0.13 * cos(t * 0.86) + work * (checkingWatch ? 0.31 : -0.31),
      -lean + speaking * 0.066 * cos(t * 3.3),
    )
    const blink = Math.abs(((t + 0.1) % 4.1) - 2.3)
    face.eyes.scale.y = 0.07 + 0.93 * clamp(blink / 0.093)
    face.brow.position.y = 0.15 + 0.005 * speaking * (1 + 0.48 * breath) + 0.006 * scare - 0.003 * (1 - mood)
    face.lips.position.y = 0.038 - 0.0035 * Math.abs(sin(t * 11.1)) * speaking
    shadow.scale.y = 0.34 + 0.14 * gait
    for (const { s, hip, knee, ankle, shoulder, elbow, wrist } of limbs) {
      // Two-link sagittal IK plants each sole during its stance phase.
      const reach = s * sin(phase) * gait
      const lift = Math.max(0, s * cos(phase) + (costume ? 0.3 * running : 0)) * gait
      const z = reach * (19 + running * (costume ? 17 : 7))
      const y = 82 - dip - lift * (8 + 9 * running)
      const d = Math.min(81.999, Math.hypot(y, z))
      const thigh = -Math.atan2(z, y) - Math.acos((d * d + 42 * 42 - 40 * 40) / (84 * d))
      const flex = Math.acos((d * d - 42 * 42 - 40 * 40) / (2 * 42 * 40))
      hip.rotation.x = thigh
      knee.rotation.x = flex
      ankle.rotation.x = -thigh - flex + 0.17 * lift
      ankle.rotation.y = 0.094 * s
      const carry = !costume && s < 0 && index !== 2 && index !== 4
      const ledger = carry ? (index === 3 ? 0.87 : 0.62) : 0
      const gesture = s > 0 ? speaking * (0.8 + 0.2 * cos(t * 5.1)) : 0
      const wave =
        s > 0 ? speaking * clamp((1.12 - greeting) * 2.31) * (index === 3 ? 0.32 : index === 1 ? 0.63 : 1) : 0
      const watch = s > 0 && checkingWatch ? work : 0
      const tool = !costume && s < 0 && index === 4
      const swing = reach * (0.53 + running * 0.22) * (tool ? 0.29 : carry ? 0.32 : 1)
      const check = carry ? work : 0
      shoulder.rotation.set(
        0.075 + swing - 0.2 * gesture - 0.13 * ledger - 0.58 * watch - 0.27 * check - 0.42 * wave,
        -s * (0.39 * ledger + 0.21 * check + 0.18 * gesture + 0.55 * watch),
        s * (0.112 + 0.088 * gesture + watch * 0.18 + 0.067 * scare + 0.62 * wave),
      )
      elbow.rotation.x =
        -0.19 -
        1.23 * ledger -
        (index === 1 ? 1.08 : 0.65) * check -
        1.27 * gesture -
        (tool ? 0.05 : 0.72) * running -
        watch * 1.56 -
        wave * 0.61
      elbow.rotation.z = s * wave * (0.44 + 0.29 * sin(14 * greeting))
      wrist.rotation.set(
        -0.024 - 0.13 * gesture + (tool ? 0.19 - swing : 0),
        -s * 0.042,
        -s * (0.06 + gesture * 0.22) + wave * 0.36 * cos(14 * greeting),
      )
    }
  }
  function dispose() {
    model.geometry.dispose()
    model.material.dispose()
    model.skeleton.dispose()
    shadow.geometry.dispose()
    shadow.material.dispose()
  }
  animate(0)
  return { root, animate, dispose }
}
