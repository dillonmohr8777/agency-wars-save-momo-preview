// Enameled steel, cut brick and brass fittings for the old signal works.
// Each static fabrication is two draws, regardless of the number of joints.
import * as T from '../vendor/three.js'
import { random } from './city.js'

export const pi = Math.PI,
  half = pi / 2
const v = new T.Vector3(),
  n = new T.Vector3()
const unit = new T.BoxGeometry(),
  axle = new T.CylinderGeometry(1, 1, 1, 12)
const disc = new T.CylinderGeometry(1, 1, 1, 36),
  bead = new T.SphereGeometry(1, 12, 8)
const color = new T.Color()
const black = 0x0a1b27,
  copper = 0xb36939,
  brass = 0xe4a85b,
  white = 0xffe8be,
  silver = 0x869ca2
const livery = [
  [0x146164, 0x70e3cc, 0xf99751, 0x142a37],
  [0x214878, 0x55ccff, 0xffc954, 0x122039],
  [0x63373d, 0xffad6b, 0xf06040, 0x231e32],
]

export function joint(parent, x = 0, y = 0, z = 0) {
  const a = new T.Group()
  a.position.set(x, y, z)
  parent.add(a)
  return a
}

export function mesh(parent, g, material, x = 0, y = 0, z = 0) {
  const a = new T.Mesh(g, material)
  a.position.set(x, y, z)
  parent.add(a)
  return a
}

export function image(w, h, paint) {
  const cvs = document.createElement('canvas')
  cvs.width = w
  cvs.height = h
  paint(cvs.getContext('2d'), w, h)
  const t = new T.CanvasTexture(cvs)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}

export function tile(parent, map, x, y, z, w, h, tilt = 0, yaw = 0) {
  const mat = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
  const a = mesh(parent, new T.PlaneGeometry(w, h), mat, x, y, z)
  a.rotation.set(tilt, yaw, 0)
  return a
}

// Transform directly from a short list of reusable primitive templates. Vertex
// color stores local occlusion and lamp spill. Only large fixtures cast light.
export class Batch {
  constructor() {
    this.coord = [[], []]
    this.norm = []
    this.rgb = [[], []]
    this.idx = [[], []]
    this.q = new T.Quaternion()
    this.euler = new T.Euler()
  }
  put(g, x, y, z, w, h, d, c, rx = 0, ry = 0, rz = 0, bright = false) {
    const i = bright ? 1 : 0,
      p = this.coord[i],
      j = p.length / 3
    const { position, normal } = g.attributes
    this.q.setFromEuler(this.euler.set(rx, ry, rz))
    color.setHex(c)
    for (let a = 0; a < position.count; a++) {
      v.fromBufferAttribute(position, a)
      const shade = bright ? 1 : 0.82 + 0.15 * v.y
      v.set(v.x * w, v.y * h, v.z * d).applyQuaternion(this.q)
      p.push(v.x + x, v.y + y, v.z + z)
      this.rgb[i].push(color.r * shade, color.g * shade, color.b * shade)
      if (!i) {
        n.fromBufferAttribute(normal, a)
        n.set(n.x / w, n.y / h, n.z / d)
          .normalize()
          .applyQuaternion(this.q)
        this.norm.push(n.x, n.y, n.z)
      }
    }
    const idx = g.index?.array
    if (idx) for (let a = 0; a < idx.length; a++) this.idx[i].push(j + idx[a])
    else for (let a = 0; a < position.count; a++) this.idx[i].push(j + a)
  }
  box(x, y, z, w, h, d, c, rx = 0, ry = 0, rz = 0, lit = false) {
    this.put(unit, x, y, z, w, h, d, c, rx, ry, rz, lit)
  }
  light(x, y, z, w, h, d, c, rx = 0, ry = 0, rz = 0) {
    this.box(x, y, z, w, h, d, c, rx, ry, rz, true)
  }
  drum(x, y, z, r, h, c, rx = 0, rz = 0, lit = false, fine = false) {
    this.put(fine ? disc : axle, x, y, z, r, h, r, c, rx, 0, rz, lit)
  }
  gem(x, y, z, w, h, d, c, lit = false) {
    this.put(bead, x, y, z, w, h, d, c, 0, 0, 0, lit)
  }
  wire(points, r, c, lit = false) {
    const path = new T.CatmullRomCurve3(points.map((a) => new T.Vector3(...a)))
    const tube = new T.TubeGeometry(path, points.length * 4, r, 6)
    this.put(tube, 0, 0, 0, 1, 1, 1, c, 0, 0, 0, lit)
    tube.dispose()
  }
  finish(parent) {
    for (let i = 0; i < 2; i++) {
      if (!this.idx[i].length) continue
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(this.coord[i], 3))
      g.setAttribute('color', new T.Float32BufferAttribute(this.rgb[i], 3))
      if (!i) g.setAttribute('normal', new T.Float32BufferAttribute(this.norm, 3))
      g.setIndex(this.idx[i])
      mesh(
        parent,
        g,
        i
          ? new T.MeshBasicMaterial({ vertexColors: true })
          : new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.25, roughness: 0.51 }),
      )
    }
  }
}

function surfaces(level) {
  const rng = random(1308)
  const tiles = image(1024, 1024, (c, w, h) => {
    c.fillStyle = '#26313b'
    c.fillRect(0, 0, w, h)
    for (let j = 0; j < 16; j++)
      for (let i = -1; i < 8; i++) {
        const x = i * 128 + (j % 2) * 64,
          y = j * 64
        c.fillStyle = 'hsl(' + [168, 201, 12][level] + ' 21% ' + (53 + 12 * rng()) + '%)'
        c.fillRect(x + 2, y + 1, 125, 62)
        c.fillStyle = '#ffffff63'
        c.fillRect(x + 2, y + 2, 124, 2)
        c.fillStyle = '#13192352'
        c.fillRect(x + 1, y + 59, 126, 4)
      }
    for (let i = 0; i < 900; i++) {
      c.fillStyle = 'rgba(14,17,14,' + rng() * 0.045 + ')'
      c.fillRect(rng() * w, rng() * h, 1 + rng() * 9, 20 + rng() * 470)
    }
    const g = c.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, '#061122c5')
    g.addColorStop(0.41, '#06112208')
    g.addColorStop(1, '#06112294')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
  })
  tiles.wrapS = T.RepeatWrapping
  tiles.repeat.x = 6
  const wall = new T.MeshStandardMaterial({ map: tiles, roughness: 0.43, metalness: 0.27 })
  wall.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 at;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n at=(modelMatrix*vec4(position,1.)).xyz;',
      )
    shader.fragmentShader =
      'varying vec3 at;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float d=abs(mod(at.z+3.5,5.)-2.5);
      float lamp=exp(-.46*d*d-.21*pow(abs(at.y-2.),2.));
      float shade=.17+.83*smoothstep(.33,2.,at.y);
      outgoingLight*=shade*.53;
      outgoingLight+=vec3(.37,.135,.052)*lamp*shade;
      #include <opaque_fragment>
    `,
      )
  }
  const slate = image(1024, 1024, (c, w, h) => {
    c.fillStyle = '#192635'
    c.fillRect(0, 0, w, h)
    for (let y = 0; y < h; y += 128)
      for (let x = 0; x < w; x += 128) {
        const b = Math.floor(rng() * 12)
        c.fillStyle = 'rgb(' + (63 + b) + ',' + (79 + b) + ',' + (88 + b) + ')'
        c.fillRect(x + 1, y + 1, 126, 126)
        c.fillStyle = '#95abc375'
        c.fillRect(x + 1, y + 2, 125, 1)
        c.fillStyle = '#131e28'
        c.fillRect(x + 2, y + 124, 126, 3)
        for (let i = 0; i < 4; i++) {
          c.beginPath()
          c.arc(x + 9 + (i % 2) * 110, y + 9 + (i > 1 ? 110 : 0), 1.8, 0, pi * 2)
          c.fill()
        }
        for (let i = 0; i < 100; i++) {
          c.fillStyle = 'rgba(7,19,25,' + rng() * 0.27 + ')'
          c.fillRect(x + rng() * 126, y + rng() * 126, rng() * 5, rng() * 3)
        }
      }
    for (let i = 0; i < 1300; i++) {
      c.fillStyle = 'rgba(236,247,250,' + rng() * 0.12 + ')'
      c.fillRect(rng() * w, rng() * h, 7 + rng() * 44, 1)
    }
  })
  slate.wrapS = slate.wrapT = T.RepeatWrapping
  slate.repeat.set(2.25, 3)
  const floor = new T.MeshStandardMaterial({ map: slate, roughness: 0.51, metalness: 0.13 })
  floor.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 at;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n at=(modelMatrix*vec4(position,1.)).xyz;',
      )
    shader.fragmentShader =
      'varying vec3 at;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec2 q=vec2(abs(at.x),mod(at.z+3.5,5.)-2.5);
      float pools=exp(-.18*pow(abs(q.x-7.6),2.)-.31*q.y*q.y);
      float leak=pow(1.-max(.0,normalize(cameraPosition-at).y),2.);
      float stain=texture2D(map,at.xz*.227).b;
      float ao=smoothstep(.12,2.4,8.5-q.x);
      float glint=sin(at.z*24.+sin(at.x*.57))*.015+sin(at.x*57.+at.z*7.)*.017;
      outgoingLight*=vec3(.36,.49,.55)*(.43+.57*ao);
      outgoingLight+=vec3(.09,.43,.42)*(.33+.35*sin(at.z*5.1)+stain)*exp(-1.1*abs(at.x+glint))*leak;
      outgoingLight+=vec3(.48,.19,.052)*pools*(.24+leak+stain*.7)*ao;
      outgoingLight+=vec3(.017,.08,.126)*leak*(.3+4.*stain)*max(0.,1.-abs(q.x-2.)*.37);
      #include <opaque_fragment>
    `,
      )
  }
  return { floor, wall }
}

export function softLens() {
  return image(128, 128, (c, w, h) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [a, b] of [
      [0, 1],
      [0.07, 0.75],
      [0.2, 0.36],
      [0.48, 0.115],
      [0.68, 0.047],
      [1, 0],
    ])
      g.addColorStop(a, 'rgba(255,255,255,' + b + ')')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
  })
}

function signMap(kind, number, accent) {
  const label = { echo: 'LISTENING ROOM', coil: 'POWER TRANSFER', duet: 'ECHO CHAMBER' }[kind]
  return image(1024, 320, (c, w, h) => {
    c.fillStyle = '#0b2127'
    c.fillRect(0, 0, w, h)
    c.strokeStyle = '#e4c49a'
    c.lineWidth = 6
    c.strokeRect(13, 13, w - 26, h - 26)
    c.lineWidth = 2
    c.strokeRect(24, 24, w - 48, h - 48)
    c.fillStyle = accent
    c.fillRect(38, 38, 196, 244)
    c.fillStyle = '#091626'
    c.textAlign = 'center'
    c.font = '158px Title'
    c.fillText('0' + number, 137, 223)
    c.fillStyle = '#ffeac2'
    c.font = '82px Title'
    c.fillText(label, 617, 171, 692)
    c.fillStyle = accent
    c.font = '36px Label'
    c.fillText('R A D I O   /   U N D E R G R O U N D', 616, 242, 675)
    for (let i = 0; i < 19; i++) {
      const x = 285 + i * 36
      c.fillRect(x, 51, 28, 6)
    }
  })
}

function wayfinding(edition) {
  return image(1024, 320, (c, w, h) => {
    const warm = edition === 0
    c.fillStyle = warm ? '#d86835' : '#102e40'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#f7e5bc'
    c.strokeStyle = c.fillStyle
    c.lineWidth = 6
    c.strokeRect(14, 14, w - 28, h - 28)
    if (warm) {
      c.font = '187px Title'
      c.fillText('88.8', 43, 201, 393)
      c.font = '53px Label'
      c.fillText('F R E E   R A D I O', 50, 272, 365)
      c.fillStyle = '#142b37'
      c.beginPath()
      c.arc(725, 160, 134, 0, pi * 2)
      c.fill()
      c.fillStyle = '#fcce80'
      for (let i = -23; i <= 23; i++) {
        const y = Math.sin(i * 0.51) * Math.cos(i * 0.13) * 68
        c.fillRect(720 + i * 10, 155 + y, 7, 11)
      }
      for (let i = -10; i <= 10; i++) {
        const y = 12 + Math.abs(Math.sin(i * 0.69) * Math.cos(i * 0.16)) * 86
        c.fillRect(721 + i * 10, 160 - y, 6, 2 * y)
      }
    } else {
      c.font = '66px Title'
      c.fillText('NIGHT LINE', 50, 98)
      c.font = '40px Label'
      c.fillStyle = '#8af1df'
      c.fillText('SERVICE   /   03', 730, 92)
      c.strokeStyle = '#f2ab45'
      c.lineWidth = 19
      c.beginPath()
      c.moveTo(50, 185)
      c.lineTo(430, 185)
      c.lineTo(486, 129)
      c.lineTo(637, 129)
      c.lineTo(702, 194)
      c.lineTo(961, 194)
      c.stroke()
      c.fillStyle = '#fff0dc'
      c.font = '36px Label'
      c.textAlign = 'center'
      for (const [j, label] of ['BRICKSIDE', 'OLD KETTLE', 'SOUTHSIDE', 'QUARTERLY', 'DOCKYARD'].entries()) {
        const x = 121 + 193 * j,
          y = j < 2 ? 185 : j === 2 ? 129 : 194
        c.beginPath()
        c.arc(x, y, 19, 0, pi * 2)
        c.fill()
        c.fillText(label, x, 266)
      }
    }
  })
}
function stencil(kind) {
  return image(512, 256, (c, w, h) => {
    c.fillStyle = '#e1eddfb5'
    c.textAlign = 'center'
    c.font = '78px Label'
    c.fillText(kind === 'echo' ? 'TUNING' : kind === 'duet' ? 'ECHO' : 'TRANSFER', w / 2, 220, 430)
    for (let i = 0; i < 2; i++) {
      const y = 24 + i * 54
      c.beginPath()
      c.moveTo(102, y + 38)
      c.lineTo(256, y)
      c.lineTo(410, y + 38)
      c.lineTo(410, y + 60)
      c.lineTo(256, y + 22)
      c.lineTo(102, y + 60)
      c.closePath()
      c.fill()
    }
  })
}
function signalBoard(a) {
  return image(1024, 240, (c, w, h) => {
    c.fillStyle = '#071622'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#875a39'
    c.fillRect(0, 0, w, 9)
    c.fillRect(0, h - 9, w, 9)
    c.textAlign = 'center'
    c.fillStyle = '#78e7de'
    c.font = '44px Label'
    c.fillText(
      a.kind === 'echo'
        ? 'P L A Y   T H E   S I G N A L'
        : a.kind === 'coil'
          ? 'P O W E R   C A R'
          : 'E C H O   S T A T I O N',
      w / 2,
      62,
    )
    c.fillStyle = '#ffd58c'
    c.font = '110px Title'
    c.fillText(
      a.kind === 'echo'
        ? a.code.map((n) => n + 1).join('   /   ')
        : a.kind === 'coil'
          ? 'PUSH TO DOCK'
          : 'LINK THREE',
      w / 2,
      193,
      940,
    )
    c.fillStyle = '#0002'
    for (let y = 0; y < h; y += 6) c.fillRect(0, y, w, 2)
  })
}

function arch(b, z, palette) {
  const [paint, ice, fire] = palette
  const segments = 20
  for (let j = 0; j < segments; j++) {
    const x = 8.6 * Math.cos((j * pi) / segments),
      y = 3.15 + 5.45 * Math.sin((j * pi) / segments)
    const X = 8.6 * Math.cos(((j + 1) * pi) / segments),
      Y = 3.15 + 5.45 * Math.sin(((j + 1) * pi) / segments)
    const length = Math.hypot(x - X, y - Y),
      turn = Math.atan2(Y - y, X - x)
    b.box((x + X) / 2, (y + Y) / 2, z, length + 0.04, 0.22, 0.28, paint, 0, 0, turn)
    b.box((x + X) / 2, (y + Y) / 2, z + 0.147, length + 0.056, 0.29, 0.055, black, 0, 0, turn)
    b.box((x + X) / 2, (y + Y) / 2, z + 0.181, length + 0.07, 0.05, 0.03, brass, 0, 0, turn)
    if ((j > 1 && j < 6) || (j > 13 && j < 18))
      b.light((x + X) * 0.493, (y + Y) * 0.493, z + 0.16, length - 0.07, 0.032, 0.075, ice, 0, 0, turn)
  }
  for (const side of [-1, 1]) {
    const x = side * 8.44
    b.box(x, 1.88, z, 0.48, 3.76, 0.56, paint)
    for (const [y, w, h] of [
      [0.21, 0.72, 0.42],
      [0.57, 0.61, 0.27],
      [2.97, 0.63, 0.21],
      [3.23, 0.87, 0.29],
    ])
      b.box(x, y, z, w, h, w, black)
    b.box(x - side * 0.22, 1.7, z, 0.1, 1.98, 0.12, copper)
    b.light(x - side * 0.305, 1.7, z, 0.045, 1.66, 0.088, fire)
    for (const y of [0.55, 2.98, 3.2]) b.box(x, y, z, 0.56, 0.068, 0.8, brass)
    b.box(side * 7.68, 3.17, z, 0.98, 0.16, 0.28, black)
    b.box(side * 7.21, 3.38, z, 0.08, 0.48, 0.14, brass)
    b.light(side * 7.43, 3.055, z, 0.61, 0.069, 0.16, white)
    b.box(side * 7.96, 4.4, z, 0.38, 0.41, 0.36, copper)
    b.box(side * 8.21, 4.34, z, 0.61, 0.18, 0.15, black)
  }
}
function barrel(parent, first, last) {
  const vertices = [],
    colors = [],
    idx = []
  const c = new T.Color()
  for (let i = 0; i <= 48; i++) {
    const step = (i * pi) / 48
    const x = 8.72 * Math.cos(step),
      y = 3.14 + 5.66 * Math.sin(step)
    for (const z of [first, last]) {
      vertices.push(x, y, z)
      c.setHex(i % 2 ? 0x334855 : 0x243342)
      colors.push(c.r, c.g, c.b)
    }
    if (i) {
      const k = i * 2
      idx.push(k - 2, k - 1, k, k, k - 1, k + 1)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  mesh(parent, g, new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true }))
}

function speaker(b, x, y, z, r) {
  b.drum(x, y, z, r, 0.21, black, half, 0, false, true)
  b.drum(x, y, z + 0.12, r * 0.91, 0.07, copper, half, 0, false, true)
  b.drum(x, y, z + 0.17, r * 0.84, 0.09, black, half, 0, false, true)
  b.drum(x, y, z + 0.24, r * 0.48, 0.09, 0x344652, half, 0, false, true)
  b.gem(x, y, z + 0.26, r * 0.24, r * 0.24, 0.16, brass)
  for (let i = 0; i < 8; i++) {
    const t = (2 * pi * i) / 8
    b.gem(x + r * 0.946 * Math.cos(t), y + r * 0.946 * Math.sin(t), z + 0.141, 0.028, 0.028, 0.02, brass)
  }
}

function booth(parent, u, palette) {
  const [paint, ice, , dark] = palette
  const b = new Batch(),
    z = u.exit.z - 2.3
  b.box(0, 3.7, z - 1.1, 18, 12, 0.35, 0x102b35)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const x = side * (3.4 + i * 0.407)
      const y = 1.8 + Math.sin(i * 0.87 + 1.3) * 1.19
      b.drum(x, y - 0.25, z - 0.42, 0.155, 2 * y + 1, i % 2 ? copper : paint)
      b.drum(x, 2 * y + 0.25, z - 0.42, 0.18, 0.16, brass)
      b.light(x, 2 * y + 0.34, z - 0.42, 0.12, 0.064, 0.12, ice)
    }
    b.box(side * 2.72, 1.31, z, 1.58, 2.6, 0.96, paint)
    for (const y of [0.71, 1.96]) speaker(b, side * 2.72, y, z + 0.49, 0.596)
    b.light(side * 1.77, 2.43, z, 0.067, 4.86, 0.08, ice)
    b.drum(side * 1.91, 2.25, z, 0.096, 4.5, brass)
  }
  b.box(0, 1.9, z - 0.44, 3.82, 3.98, 0.45, dark)
  for (let i = -10; i <= 10; i++) {
    b.box(i * 0.16, 2.45, z - 0.17, 0.09, 1.79, 0.12, paint)
    const h = 0.16 + 1.05 * Math.abs(Math.sin(i * 1.28) * Math.cos(i * 0.52))
    b.light(i * 0.16, 2.49, z - 0.09, 0.07, h, 0.03, Math.abs(i) > 6 ? ice : 0xffb854)
  }
  b.box(0, 3.92, z, 3.61, 1.1, 0.53, brass)
  b.box(0, 3.92, z + 0.27, 3.46, 0.96, 0.04, black)
  b.box(0, 0.44, z + 0.4, 3.9, 0.88, 1.06, paint)
  b.box(0, 0.96, z + 0.4, 4.1, 0.165, 1.18, copper)
  b.box(0, 0.92, z + 0.4, 4.14, 0.058, 1.2, brass)
  b.drum(0, 1.4, z + 0.65, 0.051, 0.72, brass)
  b.box(0, 1.86, z + 0.65, 0.44, 0.65, 0.34, brass)
  b.gem(0, 2.17, z + 0.65, 0.218, 0.166, 0.17, brass)
  b.gem(0, 1.56, z + 0.65, 0.218, 0.11, 0.17, brass)
  b.wire(
    [
      [-0.297, 1.89, z + 0.65],
      [-0.28, 1.52, z + 0.65],
      [0, 1.41, z + 0.65],
      [0.28, 1.52, z + 0.65],
      [0.297, 1.89, z + 0.65],
    ],
    0.037,
    copper,
  )
  for (const side of [-1, 1]) b.drum(side * 0.26, 1.89, z + 0.65, 0.066, 0.12, paint, 0, half)
  for (const side of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const x = side * (0.52 + j * 0.316)
      b.box(x, 1.056, z + 0.252, 0.081, 0.012, 0.42, dark)
      b.box(x, 1.106, z + 0.26 + Math.cos(j * 1.7) * 0.105, 0.117, 0.071, 0.116, silver)
    }
    b.box(side * 0.92, 0.47, z + 0.963, 1.69, 0.603, 0.041, dark)
    for (let j = 0; j < 6; j++) b.box(side * 0.92, 0.274 + j * 0.078, z + 0.99, 1.47, 0.024, 0.047, brass)
  }
  for (let j = 0; j < 6; j++) b.box(0, 1.68 + j * 0.079, z + 0.83, 0.372, 0.039, 0.03, black)
  for (let j = 0; j < 12; j++) {
    const x = (j - 5.5) * 0.28
    b.drum(x, 1.06, z + 0.86, 0.065, 0.098, j % 4 ? black : brass)
    b.light(x, 1.049, z + 0.5, 0.08, 0.01, 0.27, j % 3 ? ice : white)
  }
  for (const side of [-1, 1]) {
    const x = side * 1.81
    b.box(x, 0.03, z + 4.8, 0.12, 0.055, 7.4, brass)
    b.light(x, 0.066, z + 4.8, 0.041, 0.016, 7.37, ice)
    for (let j = 0; j < 3; j++) {
      b.box(side * (2.27 + j * 0.45), 0.025, z + 6.73, 0.21, 0.046, 2.9, paint)
      b.light(side * (2.27 + j * 0.45), 0.057, z + 6.73, 0.081, 0.014, 1.5 + j * 0.45, 0xffbc70)
    }
  }
  b.finish(parent)
  const call = image(768, 202, (c, w, h) => {
    c.fillStyle = '#ed532d'
    c.fillRect(0, 0, w, h)
    c.strokeStyle = '#fff4cf'
    c.lineWidth = 5
    c.strokeRect(12, 12, w - 24, h - 24)
    c.fillStyle = '#fff4cf'
    c.textAlign = 'center'
    c.font = '148px Title'
    c.fillText('ON AIR', w * 0.5, 166)
  })
  tile(parent, call, 0, 3.92, z + 0.305, 3.37, 0.89)
}

function canal(parent, z) {
  const mat = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 } },
    vertexShader: `
      varying vec3 pt;
      void main(){vec4 p=modelMatrix * vec4(position,1.);pt=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `
      varying vec3 pt;
      uniform float clock;
      void main(){
        vec2 uv=pt.xz;
        float a=sin(uv.y*7.+clock*1.95+sin(uv.x*2.))+sin(uv.x*5.+clock*1.5);
        float r=.13*a+.052*sin(uv.y*24.-uv.x*3.+clock*2.);
        float col=abs(mod(uv.x+1.5+r,3.)-1.5);
        float gleam=pow(abs(sin(uv.y*26.+sin(uv.x*4.)+r*8.)),9.);
        vec3 water=mix(vec3(.026,.075,.137),vec3(.07,.29,.33),.5+.48*a);
        water+=vec3(.32,.53,.55)*exp(-col*col*9.)*(gleam+.15);
        water+=vec3(.89,.48,.14)*exp(-pow(abs(abs(uv.x+r)-2.),2.)*2.8)*gleam;
        gl_FragColor=vec4(water,1.);
      }`,
  })
  const plane = mesh(parent, new T.PlaneGeometry(17.6, 8.3), mat, 0, -1.48, z - 22)
  plane.rotation.x = -half
  return mat.uniforms.clock
}

export function buildDepot(parent, u) {
  const palette = livery[u.level]
  const [paint, ice, fire, dark] = palette
  const { floor, wall } = surfaces(u.level)
  const clocks = [],
    glows = [],
    signs = [wayfinding(0), wayfinding(1)],
    headers = []
  for (const [index, a] of u.stations.entries()) {
    const z = a.z,
      room = joint(parent),
      b = new Batch()
    const top = z + (index === 0 ? 11 : 4),
      bottom = z - 26
    const center = (top + bottom) / 2,
      length = top - bottom
    barrel(room, top, bottom)
    // Inlaid floor arrow and drains along the outer lane.
    tile(room, stencil(a.kind), 0, 0.0213, z - 3.6, 2.82, 1.43, -half)
    for (const side of [-1, 1]) {
      b.box(side * 7.16, 0.012, z - 6, 0.46, 0.024, 20, dark)
      for (let j = 0; j < 81; j++) b.box(side * 7.16, 0.027, z + 3.9 - 0.245 * j, 0.397, 0.014, 0.107, silver)
      for (let j = 0; j < 5; j++) {
        const corner = side * 5.95,
          at = z + 2.36 - j * 4.75
        b.box(corner, 0.016, at, 0.42, 0.017, 0.14, 0xffd899)
        b.box(corner + side * 0.14, 0.017, at - 0.26, 0.14, 0.017, 0.46, 0xffd899)
      }
    }
    const platform = mesh(room, new T.PlaneGeometry(17.6, length - 8), floor, 0, 0, center + 4)
    platform.rotation.x = -half
    for (const side of [-1, 1]) {
      const x = side * 8.72
      const wallpanel = mesh(room, new T.PlaneGeometry(length, 5.8), wall, x, 1.02, center)
      wallpanel.rotation.y = -side * half
      for (let j = 0; j < 5; j++) {
        const x = side * (4.6 + Math.sin(j * 1.2) * 2.35)
        const h = 3.15 + 5.45 * Math.sqrt(1 - (x / 8.6) ** 2) - 0.39
        b.drum(x, h, center, 0.082 + (j % 3) * 0.053, length, j === 2 ? copper : j % 2 ? black : paint, half)
      }
      b.box(x - side * 0.25, 0.27, center, 0.41, 0.55, length, black)
      b.box(x - side * 0.19, 0.52, center, 0.27, 0.09, length, brass)
      b.box(x - side * 0.16, 3, center, 0.32, 0.17, length, paint)
      b.light(x - side * 0.18, 2.95, center, 0.34, 0.041, length, ice)
      for (let j = 0; j < 3; j++) {
        const y = 1 + j * 0.213
        b.drum(x - side * 0.1, y, center, 0.085, length, j === 1 ? copper : black, half)
      }
      const accent = ['#83e1d1', '#86dcff', '#ffbc82'][u.level]
      const enamel = signMap(a.kind, index + 1, accent)
      for (const offset of [2, -3.4, -8, -13, -23]) {
        b.box(x - side * 0.23, 2.18, z + offset, 0.268, 1.42, 4.02, black)
        const poster =
          offset === -3.4 ? signs[side > 0 ? 0 : 1] : offset === -13 ? signs[side > 0 ? 1 : 0] : enamel
        tile(room, poster, x - side * 0.382, 2.18, z + offset, 3.96, 1.26, 0, -side * half)
      }
      for (const x of [side * 2.3, side * 6.4]) {
        b.box(x, 0.008, z - 7, 0.18, 0.015, 21, brass)
        b.box(x - side * 0.14, 0.009, z - 7, 0.043, 0.015, 21, 0xe0ba69)
        for (let n = 0; n < 10; n++)
          b.light(x, 0.018, z + 2.4 - 2.07 * n, 0.064, 0.006, 1.23, n % 3 === 1 ? fire : ice)
      }
      if (side === 1)
        for (let row = 0; row < 2; row++) {
          const base = z - 18 - row * 8
          b.box(0, -0.8, base, 17.38, 1.6, 0.22, paint)
          for (let j = -8; j <= 8; j++) {
            b.box(j, -0.5, base, 0.11, 0.96, 0.44, black)
            b.light(j, -0.7, base, 0.135, 0.33, 0.48, ice)
          }
        }
      for (let j = 0; j < 4; j++) {
        const tower = side * (3.1 + j * 1.51)
        b.box(tower, 1.25, z - 17.79, 1.33, 2.51, 0.36, paint)
        b.box(tower, 1.3, z - 17.55, 1.15, 2.2, 0.16, dark)
        for (let k = 0; k < 7; k++) {
          b.box(tower, 1.69 + 0.11 * k, z - 17.42, 0.93, 0.046, 0.14, silver, -0.18)
          b.light(tower - 0.36 + k * 0.12, 0.68, z - 17.44, 0.059, 0.12, 0.08, k % 3 ? ice : fire)
        }
        b.box(tower, 0.24, z - 17.72, 1.31, 0.48, 0.5, black)
        b.box(tower, 2.53, z - 17.73, 1.39, 0.12, 0.54, brass)
      }
      // Ceramic side marker posts and exposed hanging cable runs.
      b.box(side * 2.19, 2.16, z - 17.9, 0.39, 4.32, 0.71, black)
      b.box(side * 2.19, 2.23, z - 17.9, 0.32, 4.42, 0.81, paint)
      b.light(side * 2.19, 2.1, z - 17.43, 0.094, 3.75, 0.031, fire)
      b.wire(
        [
          [x, 4.6, z - 14],
          [side * 5.5, 3.63, z - 16],
          [side * 2.53, 4.2, z - 17.8],
        ],
        0.081,
        black,
      )
      b.wire(
        [
          [x, 4.62, z - 14],
          [side * 5.5, 3.28, z - 16],
          [side * 2.56, 4.33, z - 17.8],
        ],
        0.037,
        copper,
      )
      b.wire(
        [
          [side * 3.86, 6.49, z + 3],
          [side * 3.6, 5.37, z - 3],
          [side * 3.67, 5.18, z - 9],
          [side * 3.9, 6.51, z - 16],
        ],
        0.07,
        black,
      )
      for (let j = 0; j < 20; j++)
        b.box(side * (0.36 + j * 0.4), 0.023, z - 17.1, 0.19, 0.01, 0.73, 0xeead47, 0, -0.51)
    }
    for (let p = z + 4; p > bottom; p -= 5) {
      arch(b, p, palette)
      for (const side of [-1, 1]) {
        const x = side * 1.43
        b.box(x, 7.93, p - 2.4, 0.48, 0.31, 4.93, paint)
        b.light(x, 7.747, p - 2.4, 0.22, 0.069, 4.1, white)
        glows.push([side * 7.42, 3.09, p])
      }
    }
    const header = joint(room, 0, 4.82, z - 17.91)
    const face = new Batch()
    face.box(0, 0, -0.01, 7.6, 1.97, 0.54, black)
    face.box(0, 0, 0, 7.38, 1.82, 0.66, brass)
    for (let j = 0; j < 2; j++)
      for (const side of [-1, 1]) {
        const x = side * (3.25 + j * 0.3)
        face.gem(x, 0.91, 0.35, 0.06, 0.06, 0.032, brass)
        face.gem(x, -0.91, 0.35, 0.06, 0.06, 0.032, brass)
      }
    face.finish(header)
    tile(header, signalBoard(a), 0, 0, 0.35, 7.21, 1.69)
    headers.push(header)
    for (const side of [-1, 1]) {
      b.drum(side * 2.58, 6.7, z - 17.9, 0.054, 4.02, copper)
      speaker(b, side * 4.88, 4.55, z - 17.94, 0.88)
    }
    b.finish(room)
    clocks.push(canal(room, z))
  }
  const last = u.exit.z
  const landing = mesh(parent, new T.PlaneGeometry(17.66, 11), floor, 0, 0, last + 0.5)
  landing.rotation.x = -half
  barrel(parent, last + 6, last - 5)
  for (const side of [-1, 1])
    mesh(parent, new T.PlaneGeometry(11, 6), wall, side * 8.72, 1, last + 0.5).rotation.y = -side * half
  booth(parent, u, palette)
  const end = new Batch()
  end.box(0, 3.8, 9.6, 18, 11, 0.17, dark)
  end.box(0, 1.6, 8.96, 2.8, 3.2, 0.32, paint)
  for (const side of [-1, 1]) {
    end.box(side * 1.5, 1.7, 8.86, 0.13, 3.4, 0.46, brass)
    end.light(side * 0.11, 1.5, 8.75, 0.051, 2.72, 0.15, ice)
  }
  end.box(0, 3.78, 8.92, 4.1, 0.97, 0.38, brass)
  tile(
    parent,
    image(768, 168, (c, w, h) => {
      c.fillStyle = '#103c40'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#ffebc4'
      c.textAlign = 'center'
      c.font = '108px Title'
      c.fillText('STREET LEVEL', 384, 129)
    }),
    0,
    3.78,
    8.72,
    3.91,
    0.845,
    0,
    pi,
  )
  for (const side of [-1, 1]) {
    end.box(4.83 * side, 1.95, 9.07, 4.74, 3.9, 0.39, paint)
    end.box(4.83 * side, 1.95, 8.86, 4.38, 3.63, 0.29, black)
    for (let i = 0; i < 3; i++) {
      const x = side * (3.4 + i * 1.43)
      end.box(x, 1.9, 8.66, 1.23, 3.19, 0.16, paint)
      for (let j = 0; j < 8; j++) end.box(x, 2.38 + j * 0.113, 8.53, 0.93, 0.039, 0.13, silver, 0.24)
      end.box(x, 0.74, 8.55, 1, 0.97, 0.121, dark)
      end.light(x, 1.53, 8.53, 0.61, 0.074, 0.17, ice)
      end.box(x, 2.04, 8.55, 0.67, 0.175, 0.14, brass)
    }
    end.light(4.85 * side, 3.84, 8.56, 3.89, 0.048, 0.12, 0xffd297)
    end.wire(
      [
        [side * 1.53, 3.15, 8.9],
        [side * 3.72, 5.18, 8.86],
        [side * 7.07, 3.93, 8.95],
      ],
      0.081,
      copper,
    )
  }
  end.finish(parent)
  return { clocks, glows, headers, ice, fire, paint }
}
