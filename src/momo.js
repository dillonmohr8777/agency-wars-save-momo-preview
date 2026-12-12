// Momo is a metre tall. Static geometry is shared by the entire cast, including
// the six rescue doubles. Each actor has independent poses, LEDs and expression.
import * as T from '../vendor/three.js'

const navy = 0x102549,
  blue = 0x087dda,
  light = 0x23bcff,
  ivory = 0xfff6db
const orange = 0xff671c,
  honey = 0xffba35,
  mint = 0x73ffff,
  black = 0x071527
const cache = new Map()
const { PI, sin, cos } = Math
const unit = (x) => Math.max(0, Math.min(1, x))
function node(parent, name, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  g.name = name
  parent.add(g)
  return g
}

// Concentrate subdivisions in the actual bevel. A thin belt needs only one
// segment per corner, while the boot silhouette uses three.
function bevel(w, h, d, r, steps) {
  const n = steps * 2 + 1
  const g = new T.BoxGeometry(2, 2, 2, n, n, n)
  const { position: v, normal: normals } = g.attributes
  r = Math.min(r, w * 0.499, h * 0.499, d * 0.499)
  const inner = new T.Vector3(w / 2 - r, h / 2 - r, d / 2 - r)
  const central = new T.Vector3(),
    point = new T.Vector3()
  const edge = (a) => Math.sign(a) * unit((Math.abs(a) * n - 1) / (n - 1))
  for (let i = 0; i < v.count; i++) {
    point.fromBufferAttribute(v, i)
    central.set(Math.sign(point.x), Math.sign(point.y), Math.sign(point.z)).multiply(inner)
    point.set(edge(point.x), edge(point.y), edge(point.z)).normalize()
    normals.setXYZ(i, point.x, point.y, point.z)
    point.multiplyScalar(r).add(central)
    v.setXYZ(i, point.x, point.y, point.z)
  }
  return g
}

// Sections of the helmet and visor follow one continuous rounded profile.
// Going from the back to the front keeps the normals facing outwards.
function casing(sections) {
  const v = [],
    ix = [],
    count = 64
  const signed = (x) => Math.sign(x) * Math.pow(Math.abs(x), 0.735)
  for (let j = 0; j < sections.length; j++) {
    const [z, w, h] = sections[j]
    for (let i = 0; i < count; i++) {
      const t = (i * PI * 2) / count
      v.push(w * signed(cos(t)), h * signed(sin(t)), z)
      if (j) {
        const a = (j - 1) * count + i,
          b = (j - 1) * count + ((i + 1) % count)
        ix.push(a, b, b + count, a, b + count, a + count)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  g.setIndex(ix)
  g.computeVertexNormals()
  return g
}

function batch(group, label, paint, material) {
  if (!cache.has(label)) {
    const parts = []
    function shape(g, x, y, z, c, rx = 0, ry = 0, rz = 0) {
      if (rx) g.rotateX(rx)
      if (ry) g.rotateY(ry)
      if (rz) g.rotateZ(rz)
      g.translate(x, y, z)
      const p = g.attributes.position
      const low = new T.Color(Array.isArray(c) ? c[0] : c)
      const high = Array.isArray(c) ? new T.Color(c[1]) : low
      const rgb = new Float32Array(p.count * 3),
        temp = new T.Color()
      g.computeBoundingBox()
      const { min, max } = g.boundingBox
      for (let i = 0; i < p.count; i++) {
        const factor = (p.getY(i) - min.y) / Math.max(0.0001, max.y - min.y)
        temp
          .copy(low)
          .lerp(high, factor)
          .toArray(rgb, i * 3)
      }
      g.deleteAttribute('uv')
      g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
      parts.push(g)
    }
    const orb = (x, y, z, w, h, d, c, n = 18) =>
      shape(new T.SphereGeometry(1, n, Math.round(n * 0.67)).scale(w, h, d), x, y, z, c)
    const box = (x, y, z, w, h, d, r, c, angle = 0, steps = 1) =>
      shape(bevel(w, h, d, r, steps), x, y, z, c, 0, 0, angle)
    const disc = (x, y, z, r, t, c, axis = 'z', top = r) =>
      shape(
        new T.CylinderGeometry(top, r, t, r > 0.05 ? 36 : 20),
        x,
        y,
        z,
        c,
        axis === 'z' ? PI / 2 : 0,
        0,
        axis === 'x' ? PI / 2 : 0,
      )
    const seal = (x, y, z, r, t, c, axis = 'z') =>
      shape(
        new T.TorusGeometry(r, t, 6, 32),
        x,
        y,
        z,
        c,
        axis === 'y' ? PI / 2 : 0,
        axis === 'x' ? PI / 2 : 0,
      )
    paint({ shape, orb, box, disc, seal })
    const result = T.mergeGeometries(parts)
    parts.forEach((g) => g.dispose())
    cache.set(label, result)
  }
  const mesh = new T.Mesh(cache.get(label), material)
  mesh.castShadow = !material.userData.lit
  mesh.receiveShadow = mesh.castShadow
  mesh.name = label
  group.add(mesh)
  return mesh
}

// The display is drawn in local metres on convex glass. No floating eye pieces,
// half-hidden smiles at grazing angles, or per-frame bitmap uploads.
function visor() {
  const eyes = new T.Vector3(),
    mouth = new T.Vector3()
  const glass = new T.MeshStandardMaterial({ color: 0x0a2340, roughness: 0.32, metalness: 0.24 })
  glass.onBeforeCompile = (shader) => {
    shader.uniforms.eyes = { value: eyes }
    shader.uniforms.mouth = { value: mouth }
    shader.vertexShader =
      'varying vec2 screenPoint;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n screenPoint = position.xy;',
      )
    shader.fragmentShader =
      `
      varying vec2 screenPoint;
      uniform vec3 eyes;
      uniform vec3 mouth;
      float ink(float d){float aa=max(fwidth(d)*.55,.0005); return 1.-smoothstep(-aa,aa,d);}
    ` +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec2 pt = screenPoint - vec2(eyes.x, 0.);
      vec2 uv = vec2(abs(pt.x),pt.y);
      vec2 e = uv - vec2(.096,.018);
      e.x += e.y * eyes.z;
      float openness = eyes.y;
      e.y += (1. - openness) * (e.x * e.x * 6. + .004);
      // Squint to curved slits, retaining enough stroke to read on a phone.
      vec2 ext = vec2(.029, .005 + .048*openness);
      float corner = min(ext.y,.025);
      vec2 q = abs(e)-ext+corner;
      float eye = length(max(q,0.)) + min(max(q.x,q.y),0.)-corner;
      float lipX = clamp(pt.x,-mouth.y,mouth.y);
      float lipY = -.049 + mouth.x * (lipX*lipX/(mouth.y*mouth.y)-.64);
      float smile = length(pt - vec2(lipX,lipY))-.0057;
      float cheek = length((uv-vec2(.159,-.048))*vec2(1.,2.6))-.021;

      vec3 lake = vec3(.002,.006,.021)+vec3(.003,.022,.031)*(1.-smoothstep(-.16,.04,pt.y));
      vec3 cyan = vec3(.08,.92,1.);
      float lightD = min(eye,smile);
      lake += cyan*.15*exp(-max(0.,lightD)*102.);
      lake += vec3(.13,.029,.004)*exp(-max(0.,cheek)*100.);
      lake = mix(lake,vec3(1.,.27,.066),ink(cheek));
      lake = mix(lake,cyan,ink(smile));
      lake = mix(lake,mix(vec3(.13,.91,1.),vec3(.95,1.,.92),smoothstep(-.028,.045,pt.y)),ink(eye));

      // The overhead softbox travels across the glass as Momo turns.
      vec3 V = normalize(vViewPosition);
      vec3 refl = reflect(-V,normal);
      float edge = pow(1.-clamp(dot(normal,V),0.,1.),3.);
      float strip = smoothstep(.22,.53,refl.y+.12*refl.x);
      float stripe = 1.-smoothstep(.045,.09,abs(refl.y+.22*refl.x-.43));
      vec3 spec = vec3(.14,.28,.37)*(strip*.19+stripe*.42*smoothstep(.08,.55,-refl.x)+edge*.47);
      outgoingLight = lake + spec + min(outgoingLight*.17,vec3(.14)) + totalEmissiveRadiance*.55
          + mouth.z * vec3(.01,.13,.24);
      #include <opaque_fragment>
    `,
      )
  }
  glass.customProgramCacheKey = () => 'momo-visor-2'
  return { eyes, mouth, glass }
}

export function createMomo() {
  const root = new T.Group(),
    body = node(root, 'Momo'),
    waist = node(body, 'Gimbal')
  const head = node(waist, 'Helmet', 0, 0.64, 0)
  const stem = node(head, 'Signal mast', 0, 0.224, -0.025)
  const shell = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.17, roughness: 0.34 })
  const trim = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.44, metalness: 0.08 })
  const { eyes, mouth, glass } = visor()
  const led = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0 })
  led.userData.lit = true
  led.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      'outgoingLight = diffuseColor.rgb * 1.12 + totalEmissiveRadiance;\n#include <opaque_fragment>',
    )
  }
  led.customProgramCacheKey = () => 'momo-led-2'
  root.name = 'Momo • 01'
  batch(
    head,
    'Marine helmet',
    ({ shape, box, disc, seal }) => {
      shape(
        casing([
          [-0.231, 0, 0],
          [-0.23, 0.08, 0.059],
          [-0.224, 0.149, 0.11],
          [-0.213, 0.187, 0.137],
          [-0.192, 0.22, 0.164],
          [-0.164, 0.25, 0.185],
          [-0.13, 0.272, 0.201],
          [-0.09, 0.288, 0.214],
          [-0.042, 0.297, 0.221],
          [0.01, 0.3, 0.223],
          [0.056, 0.297, 0.221],
          [0.097, 0.29, 0.214],
          [0.134, 0.278, 0.202],
          [0.16, 0.261, 0.188],
          [0.199, 0.222, 0.146],
        ]),
        0,
        0,
        0,
        [0x033d89, 0x24aafa],
      )
      // Compressed rubber gasket, brushed edge and ceramic inner lip.
      shape(
        casing([
          [0.129, 0.27, 0.19],
          [0.146, 0.282, 0.198],
          [0.161, 0.279, 0.194],
        ]),
        0,
        0,
        0,
        navy,
      )
      shape(
        casing([
          [0.154, 0.281, 0.197],
          [0.162, 0.281, 0.196],
          [0.182, 0.277, 0.189],
          [0.197, 0.271, 0.182],
          [0.201, 0.267, 0.177],
        ]),
        0,
        0,
        0,
        [0x4495c5, 0xe0faff],
      )
      shape(
        casing([
          [0.195, 0.271, 0.181],
          [0.207, 0.265, 0.174],
          [0.21, 0.255, 0.165],
        ]),
        0,
        0,
        0,
        black,
      )
      for (const s of [-1, 1]) {
        disc(s * 0.286, -0.018, 0, 0.105, 0.053, navy, 'x')
        disc(s * 0.313, -0.018, 0, 0.095, 0.026, [0x80b1c6, ivory], 'x')
        seal(s * 0.326, -0.018, 0, 0.083, 0.008, ivory, 'x')
        disc(s * 0.329, -0.018, 0, 0.073, 0.018, [0x05428c, light], 'x')
        seal(s * 0.338, -0.018, 0, 0.051, 0.006, navy, 'x')
        disc(s * 0.34, -0.018, 0, 0.045, 0.013, orange, 'x')
        disc(s * 0.348, -0.018, 0, 0.038, 0.012, [orange, honey], 'x')
        for (let j = -1; j <= 1; j++)
          box(s * 0.354, -0.018, j * 0.017, 0.004, 0.036 - Math.abs(j) * 0.013, 0.006, 0.002, navy)
        for (let i = 0; i < 3; i++)
          shape(
            bevel(0.014, 0.071 - i * 0.009, 0.008, 0.003, 1),
            s * (0.111 + i * 0.026),
            0.001,
            -0.23 + i * 0.004,
            navy,
            0,
            -s * 0.17,
            -0.22 * s,
          )
      }
      box(0, 0, -0.23, 0.17, 0.096, 0.022, 0.01, navy, 0, 2)
      box(0, 0, -0.24, 0.152, 0.077, 0.011, 0.005, black)
      disc(0, 0.222, -0.025, 0.054, 0.016, navy, 'y')
      disc(0, 0.234, -0.025, 0.044, 0.015, honey, 'y', 0.032)
    },
    shell,
  )
  batch(
    head,
    'Porthole',
    ({ shape }) => {
      const sections = []
      for (let j = 10; j >= 0; j--) {
        const r = j / 10
        sections.push([0.275 - 0.067 * r * r, 0.261 * r, 0.17 * r])
      }
      shape(casing(sections), 0, 0, 0, ivory)
    },
    glass,
  )
  batch(
    head,
    'Signal bars',
    ({ box }) => {
      for (const s of [-1, 1]) {
        box(0.029 * s, 0.005, -0.246, 0.067, 0.012, 0.006, 0.003, mint, -0.62 * s)
        box(0.021 * s, -0.015, -0.246, 0.045, 0.007, 0.006, 0.003, light, -0.62 * s)
      }
    },
    led,
  )
  batch(
    stem,
    'Mast',
    ({ disc }) => {
      disc(0, 0.053, 0, 0.016, 0.09, [navy, blue], 'y', 0.012)
      disc(0, 0.077, 0, 0.022, 0.018, ivory, 'y')
      disc(0, 0.089, 0, 0.023, 0.01, navy, 'y')
    },
    shell,
  )
  const bulb = new T.MeshStandardMaterial({
    vertexColors: true,
    emissive: 0xff7d18,
    metalness: 0.12,
    roughness: 0.27,
  })
  const beacon = batch(
    stem,
    'Beacon',
    ({ orb }) => {
      orb(0, 0, 0, 0.049, 0.049, 0.049, [0xff6516, 0xffdd37], 28)
    },
    bulb,
  )
  beacon.position.y = 0.132

  batch(
    waist,
    'Cabin',
    ({ box, disc, orb, seal }) => {
      disc(0, 0.417, 0, 0.115, 0.075, navy, 'y')
      orb(0, 0.278, 0, 0.172, 0.16, 0.136, [0x033872, light], 24)
      box(0, 0.29, 0.052, 0.278, 0.224, 0.202, 0.092, [0x6b9ebc, ivory], 0, 3)
      // Rescue collar with an offset clasp.
      disc(0, 0.399, 0, 0.16, 0.042, [0xdb4111, orange], 'y', 0.167)
      seal(0, 0.417, 0, 0.16, 0.011, honey, 'y')
      box(-0.092, 0.396, 0.134, 0.075, 0.045, 0.043, 0.013, honey, -0.18, 2)
      box(-0.092, 0.396, 0.155, 0.043, 0.022, 0.009, 0.004, orange, -0.18)
      box(-0.12, 0.345, 0.11, 0.04, 0.093, 0.037, 0.01, orange, -0.4)
      disc(0, 0.293, 0.151, 0.079, 0.03, navy)
      seal(0, 0.293, 0.167, 0.068, 0.006, light)
      disc(0, 0.293, 0.167, 0.062, 0.017, [0x053979, blue])
      box(0, 0.292, -0.119, 0.224, 0.19, 0.105, 0.042, navy, 0, 2)
      box(0, 0.299, -0.152, 0.21, 0.167, 0.067, 0.03, [0x034890, light], 0, 2)
      disc(0, 0.302, -0.186, 0.066, 0.017, navy)
      seal(0, 0.302, -0.197, 0.052, 0.009, ivory)
      disc(0, 0.302, -0.201, 0.04, 0.015, black)
      for (const s of [-1, 1])
        for (const j of [-1, 1]) disc(s * 0.073, 0.3 + j * 0.052, -0.185, 0.009, 0.009, honey)
    },
    shell,
  )
  batch(
    waist,
    'Rescue crest',
    ({ shape, disc, orb }) => {
      for (const s of [-1, 1]) {
        const m = [
          [0, 0.008],
          [0.004, 0.02],
          [0.018, 0.027],
          [0.032, 0.02],
          [0.036, 0.008],
          [0.036, -0.024],
        ]
        const stroke = new T.CatmullRomCurve3(m.map(([x, y]) => new T.Vector3(s * x, y, 0)))
        shape(new T.TubeGeometry(stroke, 18, 0.0077, 7), 0, 0.293, 0.179, ivory)
      }
      disc(0, 0.285, 0.179, 0.0077, 0.032, ivory, 'y')
      for (const x of [-0.036, 0, 0.036]) orb(x, 0.269, 0.179, 0.0077, 0.0077, 0.0077, ivory, 8)
      disc(0, 0.302, -0.211, 0.026, 0.01, mint)
    },
    led,
  )
  const arms = [],
    elbows = [],
    feet = [],
    jets = []
  for (const s of [-1, 1]) {
    const arm = node(waist, 'Shoulder ' + s, s * 0.159, 0.347, 0)
    batch(
      arm,
      'Shoulder joint',
      ({ orb, disc }) => {
        orb(0, 0, 0, 0.046, 0.052, 0.053, navy)
        disc(0, -0.053, 0, 0.035, 0.055, [0x9bbcd0, ivory], 'y', 0.038)
        disc(0, -0.081, 0, 0.035, 0.016, navy, 'y')
      },
      trim,
    )
    const elbow = node(arm, 'Elbow ' + s, 0, -0.084, 0)
    batch(
      elbow,
      'Glove ' + s,
      ({ orb, disc, seal }) => {
        orb(0, 0, 0, 0.034, 0.035, 0.034, navy, 12)
        disc(0, -0.019, 0, 0.049, 0.025, [orange, honey], 'y', 0.046)
        seal(0, -0.036, 0, 0.045, 0.005, navy, 'y')
        orb(0, -0.077, 0, 0.063, 0.066, 0.068, [0x043c88, 0x0f96f2])
        orb(-s * 0.037, -0.066, 0.053, 0.03, 0.039, 0.026, [blue, light], 16)
      },
      trim,
    )
    arms.push(arm)
    elbows.push(elbow)
    const foot = node(body, 'Boot ' + s, 0.088 * s, 0.166, 0)
    batch(
      foot,
      'Boot shell',
      ({ box, disc }) => {
        disc(0, -0.036, 0, 0.038, 0.103, navy, 'y')
        disc(0, -0.062, 0, 0.052, 0.025, ivory, 'y', 0.047)
        box(0, -0.095, 0.018, 0.149, 0.095, 0.207, 0.046, [0x0651a6, light], 0, 3)
        box(0, -0.135, 0.02, 0.154, 0.048, 0.219, 0.022, navy, 0, 2)
        box(0, -0.118, 0.021, 0.155, 0.014, 0.222, 0.007, [orange, honey], 0, 2)
        box(0, -0.069, 0.077, 0.091, 0.016, 0.028, 0.008, ivory)
        box(0, -0.073, -0.085, 0.071, 0.019, 0.011, 0.005, honey)
        // The soles face the camera when Momo pitches forward into flight.
        for (let i = 0; i < 4; i++) box(0, -0.159, -0.047 + 0.043 * i, 0.119, 0.012, 0.027, 0.005, 0x234368)
      },
      shell,
    )
    feet.push(foot)
    const pack = node(waist, 'Vector ' + s, 0.124 * s, 0.312, -0.124)
    batch(
      pack,
      'Engine',
      ({ box, disc, seal }) => {
        box(0, 0, 0, 0.074, 0.168, 0.095, 0.035, [0x0757af, 0x9cecff], 0, 2)
        disc(0, -0.061, 0, 0.044, 0.035, navy, 'y')
        seal(0, -0.073, 0, 0.042, 0.005, honey, 'y')
        disc(0, -0.088, 0, 0.049, 0.022, [0x254766, black], 'y', 0.039)
        disc(0, -0.102, 0, 0.034, 0.009, black, 'y')
        for (let j = 0; j < 3; j++) box(0, 0.044 - j * 0.021, -0.047, 0.039, 0.009, 0.009, 0.004, navy)
      },
      shell,
    )
    const jet = node(pack, 'Exhaust', 0, -0.104, 0)
    batch(
      jet,
      'Ion',
      ({ shape, disc }) => {
        disc(0, 0, 0, 0.033, 0.01, ivory, 'y')
        shape(new T.CylinderGeometry(0.033, 0.02, 0.076, 18), 0, -0.039, 0, [mint, ivory])
        shape(new T.CylinderGeometry(0.02, 0.001, 0.073, 18), 0, -0.113, 0, [blue, mint])
      },
      led,
    )
    jets.push(jet)
  }
  const pulse = node(body, 'Pulse', 0, 0.26, 0)
  batch(
    pulse,
    'Sound wave',
    ({ shape }) => {
      shape(new T.RingGeometry(0.969, 1, 80), 0, 0, 0, mint, -PI / 2)
      shape(new T.RingGeometry(0.861, 0.87, 80), 0, 0.014, 0, ivory, -PI / 2)
    },
    led,
  )
  let t = 0,
    swing = 0,
    last = '',
    entered = 0,
    yaw = 0,
    bank = 0
  const materials = [shell, trim, glass]
  function show(p, dt, motion = 'Idle', speed = 1, lift = 0, tint = 0, scale = 1) {
    dt = Math.max(0, Math.min(0.1, dt))
    t += dt
    const changed = last !== motion
    if (changed) {
      last = motion
      entered = t
    }
    const since = t - entered,
      walk = motion === 'Walk' || motion === 'Run',
      seated = motion.startsWith('Seat')
    const hovering = motion === 'FlyHappy' || motion === 'FlyGreet'
    const flight = motion === 'Flight' || hovering,
      worried = motion === 'Worried' || motion === 'SeatWorried'
    const charging = motion === 'Ability',
      joy = motion === 'Happy' || motion === 'SeatHappy' || motion === 'Greet' || hovering
    const rest = motion === 'Sleep',
      bounce = motion === 'Bounce'
    const blend = dt === 0 ? Number(changed) : 1 - Math.exp(-dt * 18)
    // A bank follows actual turning, including the wrap from 2pi to zero.
    const heading = p.yaw || 0
    const turn = dt && !changed && motion === 'Flight' ? Math.sin(heading - yaw) / dt : 0
    bank += (Math.max(-0.29, Math.min(0.29, turn * 0.115)) - bank) * (dt ? 1 - Math.exp(-dt * 7) : 1)
    yaw = heading
    swing += dt * speed * (walk ? 8 : 3.7)
    const rock = sin(swing),
      hop = sin(swing * 2)
    root.position.set(p.x, lift, p.z)
    root.rotation.set(0, PI - yaw, 0)
    root.scale.setScalar(scale)
    const drift = 0.011 * sin(3.1 * t)
    const boost = charging ? sin(unit(since / 0.56) * PI) : 0
    const baseHeight = seated
      ? -0.085
      : flight
        ? 0.09 + drift * 1.8
        : bounce
          ? 0.05 + 0.055 * Math.abs(rock)
          : 0
    body.position.y = baseHeight
    waist.position.y = walk ? 0.008 + 0.017 * Math.abs(rock) : drift * (rest ? 0.32 : 1) + boost * 0.035
    waist.rotation.set(
      hovering ? 0.025 : flight ? 0.22 : walk ? 0.11 : rest ? 0.12 : 0,
      walk ? 0.08 * rock : 0,
      walk ? rock * 0.069 : joy ? rock * 0.039 : bank,
    )
    const waving = motion === 'Greet' || motion === 'FlyGreet'
    const hello = (since + 0.24) % 6.4
    const wave = waving ? 1 : motion === 'Happy' ? unit(hello / 0.35) * unit((1.7 - hello) / 0.41) : 0
    head.rotation.set(
      (worried ? 0.135 : rest ? 0.23 : joy ? -0.05 : flight ? -0.096 : 0) +
        0.031 * sin(t * 3.2) -
        boost * 0.19,
      (rest ? 0.025 : 0.106) * sin(t * 1.64) - bank * 0.32,
      0.027 * rock + (worried ? 0.16 : wave * 0.079) - bank * 0.41,
    )
    stem.rotation.z = (walk ? 0.19 : 0.096) * sin(swing - 0.64) + (worried ? 0.37 : 0) + wave * 0.076
    stem.rotation.x = -0.14 - (flight ? 0.36 : 0) - boost * 0.42 + (rest ? 0.42 : 0)
    beacon.scale.setScalar(1 + 0.014 * sin(5.7 * t) + boost * 0.09)
    bulb.emissiveIntensity = rest ? 0.04 : 0.19 + 0.12 * sin(4.3 * t) + boost * 1.4
    led.emissiveIntensity = 1 + boost * 0.95
    const blink = Math.abs(((t + 0.4) % 4.2) - 2.1)
    const open = rest ? 0 : unit(blink * 12) * (worried ? 0.72 : joy ? 0.94 : 1)
    eyes.set(0.009 * sin(1.7 * t) + bank * 0.032, open, worried ? 0.34 : charging ? -0.27 : 0.018)
    mouth.set(
      worried ? -0.014 : rest ? 0.003 : joy ? 0.017 : 0.01,
      charging ? 0.019 : rest ? 0.021 : joy ? 0.035 : 0.029,
      boost,
    )
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1
      const greet = i === 1 ? wave : 0
      const raise = flight ? (hovering ? 0.92 : 1.26) : charging ? 1.51 : seated ? 0.63 : joy ? 0.68 : 0.35
      const reach = walk ? rock * s * 0.86 : flight && !hovering ? 0.54 : rest ? 0.035 : joy ? -0.28 : 0
      const arm = arms[i].rotation,
        elbow = elbows[i].rotation
      arm.x += (reach - greet * 0.38 - arm.x) * blend
      arm.z += (s * (raise + 0.064 * hop + greet * (1.39 - raise)) - arm.z) * blend
      elbow.x += ((worried ? -1.1 : rest ? -0.12 : flight ? -0.05 : -0.32) - greet * 0.84 - elbow.x) * blend
      elbow.z += (greet * (1.08 + 0.4 * sin(t * 10.6)) - elbow.z) * blend
      const step = walk ? Math.max(0, s * rock) : 0
      feet[i].position.y = 0.166 + step * 0.069
      feet[i].position.z = walk ? -s * hop * 0.052 : 0
      feet[i].rotation.x = seated
        ? -1.26
        : hovering
          ? 0.35 + 0.18 * s * rock
          : flight
            ? 0.8 + 0.066 * s * rock
            : step * 0.54
      feet[i].rotation.y = 0.095 * s
      jets[i].parent.rotation.z = s * (flight ? 0.44 + 0.04 * sin(swing + s) : 0.085)
      jets[i].parent.rotation.x = flight && !hovering ? 0.28 : 0
      jets[i].visible = flight || boost > 0.05 || bounce
      jets[i].scale.y = (flight ? 1.42 : 0.36 + boost) * (0.98 + 0.12 * sin(24 * t + i))
    }
    pulse.visible = charging && since < 0.74
    pulse.scale.setScalar(0.17 + unit(since / 0.74) * 0.775)
    for (const mat of materials) mat.emissive.setHex(tint)
    led.emissive.setHex(tint === 0x8b241c ? 0x913014 : charging ? 0x094053 : 0)
  }
  show({ x: 0, z: 0, yaw: PI }, 0)
  return { root, body, id: 3, show }
}
