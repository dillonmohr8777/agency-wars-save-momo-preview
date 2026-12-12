// Screen-printed canvas, theatre marquee and ropes all use the same three inks.
import * as T from '../vendor/three.js'
import { image, mesh, Batch, half, pi } from './under-depot.js'
import { random } from './city.js'

export const shows = [
  {
    name: 'THE EL',
    main: 0xe84b24,
    secondary: 0x2262a2,
    lamp: 0xffb552,
    paper: '#ffdfaa',
    ground: '#37658a',
    edge: '#0b203d',
    print: '#ec6843',
  },
  {
    name: 'PIER FOUR',
    main: 0xf58729,
    secondary: 0x138e93,
    lamp: 0x45f8e4,
    paper: '#b2fff1',
    ground: '#267375',
    edge: '#092e3f',
    print: '#ff8843',
  },
  {
    name: 'THE CROWN',
    main: 0xbc203e,
    secondary: 0x563244,
    lamp: 0xffc161,
    paper: '#ffe0a2',
    ground: '#913748',
    edge: '#311826',
    print: '#f8bb54',
  },
]
const paper = 0xffedc6
const dark = 0x101c2b
function star(c, x, y, r) {
  c.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = i * pi * 0.2,
      d = i % 2 ? r * 0.45 : r
    c.lineTo(x + d * Math.sin(a), y - d * Math.cos(a))
  }
  c.closePath()
  c.fill()
}
function letters(c, face, size, t, x, y, w) {
  c.font = face === 'Title' ? size + 'px Title' : '850 ' + size + 'px ' + face
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  c.fillText(t, x, y, w)
}

function printMat(show, small) {
  const rng = random(9224)
  const size = small ? 1024 : 2048
  return image(size, size, (c) => {
    c.scale(size / 1600, size / 1600)
    c.translate(800, 800)
    const fabric = c.createRadialGradient(20, -90, 20, 0, 0, 935)
    fabric.addColorStop(0, show.ground)
    fabric.addColorStop(0.68, show.ground)
    fabric.addColorStop(1, show.edge)
    c.fillStyle = fabric
    c.fillRect(-800, -800, 1600, 1600)
    // A slightly uneven warp and analog halftone keep the mat readable at oblique angles.
    for (let i = -800; i < 800; i += 2) {
      c.fillStyle = i % 4 ? '#0b1d3216' : '#ede9d509'
      c.fillRect(-800, i, 1600, 1)
      c.fillRect(i, -800, 1, 1600)
    }
    c.strokeStyle = show.paper
    c.fillStyle = show.paper
    for (const side of [695, 723, 775]) {
      c.lineWidth = side === 723 ? 9 : 3
      c.strokeRect(-side, -side, side * 2, side * 2)
    }
    for (let i = 0; i < 4; i++) {
      c.save()
      c.rotate(i * half)
      c.fillStyle = i % 2 ? show.print : show.paper
      for (let j = -6; j <= 6; j++) {
        c.beginPath()
        c.moveTo(j * 33, 727)
        c.lineTo(j * 33 + 21, 727)
        c.lineTo(j * 33 + 40, 773)
        c.lineTo(j * 33 + 19, 773)
        c.fill()
      }
      c.fillStyle = show.paper
      for (const k of [-1, 1]) {
        letters(c, 'Label', 31, show.name, 455 * k, 748, 295)
        for (let a = 0; a < 3; a++) star(c, (276 + 27 * a) * k, 748, 10)
      }
      c.restore()
    }
    c.save()
    c.globalAlpha = 0.34
    c.strokeStyle = show.paper
    for (const r of [307, 323, 413, 429]) {
      c.lineWidth = r === 413 ? 8 : 3
      c.beginPath()
      c.arc(0, 0, r, 0, 2 * pi)
      c.stroke()
    }
    for (let i = 0; i < 120; i++) {
      c.rotate(pi / 60)
      if (i % 12) c.fillRect(-2, -402, 4, i % 3 ? 17 : 31)
      else star(c, 0, -378, 25)
    }
    c.fillStyle = show.edge
    c.beginPath()
    c.arc(0, 0, 298, 0, pi * 2)
    c.fill()
    c.fillStyle = show.paper
    for (const k of [-1, 1]) {
      for (let t = 0; t < 4; t++) c.fillRect(-0.5 * (171 - t * 33) + 239 * k, -25 + t * 23, 171 - t * 33, 12)
    }
    // A hand-drawn broadcaster's crest in the weave, with the mascot aerial and visor.
    c.save()
    c.transform(1, 0, -0.13, 1, 0, 0)
    c.beginPath()
    c.roundRect(-136, -81, 272, 166, 48)
    c.fill()
    c.fillRect(-10, -126, 20, 60)
    c.beginPath()
    c.arc(0, -136, 26, 0, 2 * pi)
    c.fill()
    for (const k of [-1, 1]) c.fillRect(k * 157 - 11, -39, 22, 78)
    c.fillStyle = show.edge
    c.beginPath()
    c.roundRect(-112, -57, 224, 110, 38)
    c.fill()
    c.fillStyle = show.paper
    for (const k of [-1, 1]) {
      c.beginPath()
      c.roundRect(k * 54 - 14, -36, 28, 64, 12)
      c.fill()
    }
    c.restore()
    letters(c, 'Title', 72, 'AGENCY WARS', 0, 163, 417)
    letters(c, 'Label', 26, 'P H I L A D E L P H I A', 0, 219, 320)
    for (const k of [-1, 0, 1]) star(c, k * 53, -219, k ? 15 : 24)
    c.restore()
    // Scuffs, seams and a stitched hem. No random per-frame canvas work.
    for (let i = -650; i <= 650; i += 260) {
      c.fillStyle = '#0611253e'
      c.fillRect(i, -800, 2, 1600)
      c.fillStyle = '#f9f7e331'
      c.fillRect(i + 2, -800, 1, 1600)
      for (let y = -800; y < 800; y += 7) c.fillRect(i - 3, y, 1, 3)
    }
    for (let k = 0; k < 6200; k++) {
      const x = (rng() - 0.5) * 1600,
        y = (rng() - 0.5) * 1600
      c.strokeStyle = k % 2 ? '#fffbe71c' : '#091b312b'
      c.lineWidth = rng() * 2 + 0.5
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + 9 + rng() * 18, y + rng() * 20 - 10)
      c.stroke()
    }
    for (let i = 0; i < 125; i++) {
      const x = (rng() - 0.5) * 1350,
        y = (rng() - 0.5) * 1350
      c.strokeStyle = i % 2 ? '#0d173018' : '#fff5d60d'
      c.lineWidth = 1 + rng() * 6
      c.beginPath()
      c.arc(x, y, 17 + rng() * 45, rng() * pi, pi + rng())
      c.stroke()
    }
  })
}

export function deck(parent, show, small, clock, roar) {
  const mat = new T.MeshStandardMaterial({ map: printMat(show, small), roughness: 0.69, metalness: 0.025 })
  // Broad pools from the lighting towers and a subtle bounce from the apron.
  mat.onBeforeCompile = (s) => {
    s.uniforms.showTime = clock
    s.uniforms.cheer = roar
    s.fragmentShader =
      'uniform float showTime,cheer;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec2 xy=(vMapUv-.5)*2.;
      float softEdge=max(abs(xy.x),abs(xy.y));
      float centre=1.-smoothstep(.52,1.1,softEdge);
      vec2 track=vec2(sin(showTime*.66),cos(showTime*.78))*.11;
      vec2 dx=abs(xy)-vec2(.61,.55)-track;
      float pool=exp(-dot(dx,dx)*7.);
      float grazing=1.-abs(dot(normal,normalize(vViewPosition)));
      outgoingLight*=.49+.51*centre+(.26+.26*cheer)*pool;
      outgoingLight+=vec3(.009,.033,.045)*cheer*(.7+smoothstep(.6,.97,softEdge));
      outgoingLight+=vec3(.10,.145,.19)*pool*(.18+grazing*.35);
      outgoingLight+=mix(vec3(.13,.01,.0),vec3(.02,.06,.12),vMapUv.x)*smoothstep(.88,1.,softEdge);
      #include <opaque_fragment>
    `,
      )
  }
  const surface = mesh(parent, new T.PlaneGeometry(21.86, 21.86), mat)
  surface.receiveShadow = true
  surface.rotation.x = -half
  const b = new Batch()
  b.box(0, -0.63, 0, 21.8, 1.24, 21.8, dark)
  b.box(0, -0.15, 0, 21.98, 0.23, 21.98, 0x384045)
  b.box(0, -1.48, 0, 48, 0.58, 48, 0x152334)
  for (let i = 0; i < 4; i++) {
    const a = i * half,
      s = Math.sin(a),
      c = Math.cos(a)
    b.light(10.98 * s, -0.21, 10.98 * c, 21.86, 0.049, 0.034, show.lamp, 0, a)
    b.box(10.97 * s, -0.7, 10.97 * c, 21.88, 0.87, 0.06, i % 2 ? show.main : show.secondary, 0, a)
  }
  b.finish(parent)
}

export function marquees(show) {
  const board = image(1536, 384, (c) => {
    c.fillStyle = show.edge
    c.fillRect(0, 0, 1536, 384)
    c.fillStyle = '#05101b'
    c.fillRect(14, 14, 1508, 356)
    c.fillStyle = show.print
    c.fillRect(32, 32, 1472, 6)
    c.fillRect(32, 345, 1472, 6)
    for (const d of [-1, 1]) {
      c.save()
      c.translate(768 + d * 620, 188)
      c.scale(d, 1)
      for (let i = 0; i < 3; i++) {
        c.fillStyle = i === 0 ? show.paper : show.print
        c.beginPath()
        const x = i * 48
        c.moveTo(x, -80)
        c.lineTo(x + 35, -80)
        c.lineTo(x - 9, 0)
        c.lineTo(x + 35, 80)
        c.lineTo(x, 80)
        c.lineTo(x - 44, 0)
        c.fill()
      }
      c.restore()
    }
    c.fillStyle = show.paper
    letters(c, 'Label', 46, 'P H I L A D E L P H I A     /     ' + show.name, 768, 82, 905)
    c.shadowColor = show.print
    c.shadowOffsetY = 8
    c.shadowBlur = 16
    c.fillStyle = '#fff4df'
    letters(c, 'Title', 221, 'FIGHT NIGHT', 768, 247, 1040)
    c.shadowBlur = c.shadowOffsetY = 0
    c.fillStyle = '#06112455'
    for (let y = 0; y < 384; y += 5) c.fillRect(0, y, 1536, 1)
  })
  const strip = image(1024, 96, (c) => {
    c.fillStyle = '#081627'
    c.fillRect(0, 0, 1024, 96)
    c.fillStyle = show.paper
    letters(c, 'Title', 67, 'AGENCY WARS', 253, 53, 375)
    c.fillStyle = show.print
    for (const x of [24, 484, 1000]) star(c, x, 48, 19)
    c.fillStyle = show.paper
    letters(c, 'Label', 58, show.name, 742, 49, 404)
  })
  return [board, strip].map((map) => new T.MeshBasicMaterial({ map }))
}

export function ropes(parent, show, side) {
  const b = new Batch()
  const red = side < 2 ? show.main : show.secondary
  const opposite = side < 2 ? show.secondary : show.main
  const z = -10.56
  for (let k = 0; k < 4; k++) {
    const h = 0.395 + k * 0.37
    const c = [opposite, paper, 0x18263c, red][k]
    b.wire(
      Array.from({ length: 13 }, (_, j) => [1.76 * (j - 6), h - 0.077 * Math.sin((j * pi) / 12), z]),
      0.05,
      c,
    )
    for (const x of [-9.93, -5.1, 5.1, 9.93]) {
      b.drum(x, h - 0.071 * (Math.abs(x) < 7 ? 1 : 0), z, 0.061, 0.22, k === 1 ? dark : paper, 0, half)
    }
  }
  for (const x of [-5, 5]) b.box(x, 0.889, z, 0.118, 1.23, 0.124, 0xddd4bd)
  b.drum(-10.56, 0.896, z, 0.201, 1.91, dark)
  b.drum(-10.56, 1.07, z, 0.264, 1.53, red)
  b.drum(-10.56, 1.841, z, 0.244, 0.055, paper)
  for (let k = 0; k < 4; k++) {
    b.box(-10.27, 0.393 + 0.37 * k, z + 0.17, 0.54, 0.238, 0.26, red, 0, -0.68)
    b.box(-10.27, 0.393 + 0.37 * k, z + 0.17, 0.069, 0.249, 0.281, paper, 0, -0.68)
  }
  b.finish(parent)
}
