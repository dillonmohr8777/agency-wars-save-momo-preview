import { trees } from './surfaces.js'
import { pavement, festival } from './atmosphere.js'
import * as T from '../vendor/three.js'
import { S, block, random, choose, clamp } from './city.js'
import { districts } from './story.js'

const brick = ['#ad5137', '#864839', '#cf7049', '#d8936b', '#933f38', '#e4a266', '#585e6d', '#617d8a']
const ink = '#162238',
  paper = '#ffedc1'

let paint
const cell = 512
export async function loadBrick() {
  if (!paint)
    paint = new T.TextureLoader().loadAsync('./assets/frontages.webp').catch((e) => {
      paint = null
      throw e
    })
  return paint
}
function facadeMap(night, zone, art) {
  const cv = document.createElement('canvas')
  cv.width = cv.height = cell * 4
  const c = cv.getContext('2d'),
    r = random(458)
  function box(x, y, w, h, color) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  for (let a = 0; a < 16; a++) {
    c.save()
    c.translate((a % 4) * cell, Math.floor(a / 4) * cell)
    c.beginPath()
    c.rect(0, 0, cell, cell)
    c.clip()
    const wall = brick[a % 8],
      glass = a === 6 || a === 7
    box(0, 0, 512, 512, wall)
    for (let j = 0; j < 36; j++)
      for (let i = 0; i < 16; i++) {
        const x = 36 * i - (j % 2) * 18,
          y = 14.5 * j
        box(x, y, 35, 13, 'rgba(' + (r() > 0.5 ? '39,16,20' : '254,212,162') + ',' + r() * 0.15 + ')')
      }
    box(0, 0, 512, 23, '#15192777')
    box(0, 0, 512, 11, ink)
    if (a < 8) {
      const cols = glass ? 5 : a === 1 ? 2 : 3,
        rows = glass ? 4 : 3,
        w = 512 / cols,
        h = 512 / rows
      for (let i = 0; i < cols; i++)
        for (let j = 0; j < rows; j++) {
          const x = Math.round(w * i + (glass ? 4 : 30)),
            y = h * j + (glass ? 8 : 26),
            W = w - (glass ? 8 : 60),
            H = h - (glass ? 15 : 48)
          box(x - 7, y - 6, W + 14, H + 18, '#351e254b')
          box(x - 4, y - 5, W + 8, H + 10, glass ? ink : '#eed4ac')
          box(x, y, W, H, '#172237')
          const lit = night ? r() < 0.49 : r() < 0.12
          box(
            x + 6,
            y + 8,
            W - 12,
            H - 14,
            lit
              ? choose(r, ['#ffb54f', '#ffda92', '#ef9351'])
              : choose(r, ['#384460', '#253b54', '#335068', '#23354e']),
          )
          box(x + 6, y + 8, W - 12, H * 0.16, '#10142880')
          c.beginPath()
          c.moveTo(x + 6, y + H * 0.75)
          c.lineTo(x + 6, y + 24)
          c.lineTo(x + W - 8, y + 24)
          c.fillStyle = '#fffedb22'
          c.fill()
          box(x, y + H * 0.48, W, 5, ink)
          if (!glass) {
            box(x + W * 0.5 - 2, y, 4, H, ink)
            box(x - 10, y + H + 5, W + 20, 7, '#e9c198')
            box(x - 8, y - 12, W + 16, 9, '#f4c690')
          }
        }
    } else {
      const awning = ['#de4c34', '#007e8d', '#ec873b', '#366498', '#d46044', '#f8c960', '#9a503d', '#376965'][
        a - 8
      ]
      box(0, 146, 512, 366, '#192638')
      box(14, 161, 484, 319, '#30516a')
      for (let i = 0; i < 3; i++) {
        const x = i * 151 + 27
        box(x, 177, 139, 274, night ? '#f6aa50' : '#527184')
        box(x, 178, 139, 48, '#11172899')
        for (let j = 0; j < 7; j++)
          box(x + 5 + j * 18, 360 + r() * 34, 15, 70, choose(r, ['#ffb453', '#965246', '#16273c', '#c36446']))
        box(x, 422, 139, 29, ink)
        box(x, 305, 139, 8, ink)
        if (i === 1) {
          box(x, 231, 134, 266, ink)
          box(x + 12, 247, 110, 178, night ? '#ffd28e' : '#38465a')
          box(x + 99, 361, 7, 40, paper)
        }
      }
      box(0, 0, 512, 118, awning)
      box(0, 5, 512, 5, paper)
      box(0, 106, 512, 5, paper)
      box(0, 118, 512, 48, '#08182a99')
      for (let i = 0; i < 16; i++) box(i * 32, 116, 32, 35, i % 2 ? awning : paper)
      c.fillStyle = a === 13 ? ink : paper
      c.font = 'bold 68px Label'
      c.textAlign = 'center'
      c.fillText(
        [
          ['BAKERY', 'MOMENTUM', 'MARKET', 'RECORDS', 'RAFI’S', 'COFFEE', '88.8 FM', 'IRON LIBERTY'],
          ['BACKLINK', 'TOURS', 'KETTLE PRESS', 'BISTRO', 'BRASS KEY', 'SQUARE', 'BOOKS', 'LIBERTY'],
          ['NINTH ST', 'ANGELO’S', 'FRESH ICE', 'BALLPARK', 'KINGS YARD', 'SOUTHSIDE', 'GELATO', 'DINER'],
          ['CROWNLINE', 'GALLERY', 'Q4', 'NEXT SLIDE', 'BLAZER BARN', 'QUARTERLY', 'CROWNE', 'EXCHANGE'],
          ['CARGO', 'DRY DOCK', 'COLD STORAGE', 'WAREHOUSE', 'PIER 4', 'PORT OFFICE', 'GATE 12', 'SHIPYARD'],
        ][zone][a - 8],
        256,
        84,
        465,
      )
      c.fillStyle = night ? '#ff7250' : paper
      c.font = 'bold 40px Label'
      c.fillText('OPEN', 87, 291)
    }
    box(0, 0, 13, 512, '#1b111424')
    box(505, 0, 7, 512, '#0001')
    for (let i = 0; i < 2400; i++) box(r() * 512, r() * 512, r() * 2, 2, r() > 0.5 ? '#ffffff22' : '#0002')
    if (art && a !== 6 && a !== 7) {
      const dx = art.width / 4,
        dy = art.height * 0.57,
        tileHeight = a >= 8 ? art.height - dy : dy
      c.drawImage(art, dx * (a % 4) + 1, (a >= 8 ? dy : 0) + 1, dx - 2, tileHeight - 2, 0, 0, cell, cell)
      if (night) {
        c.fillStyle = 'rgba(15,29,67,.36)'
        c.fillRect(0, 0, cell, cell)
        c.globalCompositeOperation = 'lighter'
        c.globalAlpha = 0.28
        c.drawImage(art, dx * (a % 4) + 1, (a >= 8 ? dy : 0) + 1, dx - 2, tileHeight - 2, 0, 0, cell, cell)
      }
    }
    c.restore()
  }
  const map = new T.CanvasTexture(cv)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
const groundColors = ['#413e46', '#40424c', '#464249', '#45434d', '#40414a']
const colors = new Map()
function color(v) {
  if (!colors.has(v)) colors.set(v, new T.Color(v))
  return colors.get(v)
}
class Batch {
  positions = []
  colors = []
  uv = []
  index = []
  quad(a, b, c, d, hex, tex = -1, power = 1) {
    const j = this.positions.length / 3,
      q = color(hex)
    this.positions.push(...a, ...b, ...c, ...d)
    for (let i = 0; i < 4; i++) this.colors.push(q.r * power, q.g * power, q.b * power)
    if (tex >= 0) {
      const u = (tex % 4) * 0.25 + 0.001,
        v = 1 - Math.floor(tex / 4) * 0.25 - 0.249
      this.uv.push(u, v, u + 0.248, v, u + 0.248, v + 0.248, u, v + 0.248)
    }
    this.index.push(j, j + 1, j + 2, j, j + 2, j + 3)
  }
  box(x, y, z, w, h, d, hex) {
    const a = x - w / 2,
      b = x + w / 2,
      c = z - d / 2,
      f = z + d / 2,
      t = y + h
    this.quad([a, t, f], [b, t, f], [b, t, c], [a, t, c], hex, -1, 1.13)
    this.quad([a, y, f], [b, y, f], [b, t, f], [a, t, f], hex, -1, 1)
    this.quad([b, y, c], [a, y, c], [a, t, c], [b, t, c], hex, -1, 0.66)
    this.quad([a, y, c], [a, y, f], [a, t, f], [a, t, c], hex, -1, 0.63)
    this.quad([b, y, f], [b, y, c], [b, t, c], [b, t, f], hex, -1, 0.86)
  }
  plane(x, y, z, w, d, hex) {
    this.quad(
      [x - w / 2, y, z + d / 2],
      [x + w / 2, y, z + d / 2],
      [x + w / 2, y, z - d / 2],
      [x - w / 2, y, z - d / 2],
      hex,
    )
  }
  mesh(mat) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    if (this.uv.length) g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.index)
    g.computeVertexNormals()
    const m = new T.Mesh(g, mat)
    m.castShadow = true
    m.receiveShadow = true
    return m
  }
}
export class Blocks {
  constructor(parent) {
    this.parent = parent
    this.blocks = new Map()
    this.solid = new T.MeshBasicMaterial({ vertexColors: true })
    this.atlas = new Map()
    this.street = pavement()
  }
  release(block) {
    this.parent.remove(block)
    // Each block owns its geometry and instance buffers. The foliage material is shared.
    for (const mesh of block.children) {
      if (mesh.isInstancedMesh) mesh.dispose()
      mesh.geometry.dispose()
    }
  }
  clean() {
    this.blocks.forEach((block) => this.release(block))
    this.blocks.clear()
    this.last = ''
  }
  update(p, night, small, zone) {
    const I = Math.floor(p.x / S),
      J = Math.floor(p.z / S)
    const style = zone + '-' + night
    if (!this.atlas.has(style)) {
      if (this.atlas.size >= 2) {
        const [id, old] = this.atlas.entries().next().value
        old.map.dispose()
        old.dispose()
        this.atlas.delete(id)
      }
      this.atlas.set(
        style,
        new T.MeshBasicMaterial({
          map: facadeMap(night, zone, this.art),
          color: night ? 0xb4d4f9 : 0xfff1df,
          vertexColors: true,
        }),
      )
    }
    this.facade = this.atlas.get(style)
    const signature = [I, J, night, small, zone].join('/')
    if (this.last === signature) return
    this.last = signature
    const keep = new Set(),
      radius = small ? 2 : 3
    for (let i = I - radius; i <= I + radius; i++)
      for (let j = J - radius; j <= J + radius; j++) {
        const key = i + ':' + j
        keep.add(key)
        if (!this.blocks.has(key)) {
          const mesh = this.build(i, j)
          mesh.position.set(i * S, 0, j * S)
          this.parent.add(mesh)
          this.blocks.set(key, mesh)
        }
      }
    for (const [id, b] of this.blocks)
      if (!keep.has(id)) {
        this.release(b)
        this.blocks.delete(id)
      }
    this.solid.color.set(night ? 0x6987b3 : 0xfff5ed)
    this.street.userData.dark.value = night ? 1 : 0
    this.street.color.set(night ? 0xadb9ec : 0xffffff)
    this.blocks.forEach((b) => {
      b.children[1].material = this.facade
    })
  }
  build(i, j) {
    const r = random((i + 154) * 27123 + (j + 81) * 192799)
    const solids = new Batch(),
      walls = new Batch(),
      road = new Batch()
    const group = new T.Group(),
      zid = block(i, j),
      zone = districts[zid]
    const tile = S / 2
    const box = solids.box.bind(solids),
      rect = road.plane.bind(road)
    rect(tile, -0.055, tile, S, S, groundColors[(i + j + 150) % 5])
    for (let k = 0; k < 90; k++) {
      const x = r() * S,
        z = r() * S
      if (x < 11 || x > S - 11 || z < 11 || z > S - 11)
        rect(x, -0.043, z, 0.12 + r() * 0.45, 0.05 + r() * 0.25, r() > 0.5 ? '#55515a' : '#363741')
    }
    for (const a of [0, 1]) {
      const line = (u, v, w, d, hex, y = -0.028) => (a ? rect(v, y, u, d, w, hex) : rect(u, y, v, w, d, hex))
      for (const v of [-0.14, 0.14]) line(tile, v, S - 24, 0.125, '#e4ad59')
      for (const v of [-6.45, 6.45]) line(tile, v, S - 19, 0.12, '#e7d9b7')
      for (const u of [9, S - 9]) for (let b = -5; b <= 5; b++) line(u, b * 1.14, 2.65, 0.57, '#e9dec2')
      for (let u = 15; u < S - 11; u += 6) for (const v of [-4.7, 4.7]) line(u, v, 2, 0.09, '#9c9b98')
      for (const u of [14, 36, 61]) {
        if (a) box(-7.1, 0.01, u, 0.32, 0.03, 0.65, ink)
        else box(u, 0.01, -7.1, 0.65, 0.03, 0.32, ink)
      }
    }
    // Painted curb shadows, overhead signals and the raised tracks give intersections a distinct silhouette.
    for (const v of [4.6, S - 4.6]) {
      rect(tile, -0.035, v, S - 18, 5.4, '#34333f')
    }
    for (const v of [5, S - 5]) rect(v, -0.034, tile, 4.8, S - 18, '#353441')
    if ((i + j) % 2 === 0) {
      box(9, 0, 8.8, 0.14, 6.45, 0.14, ink)
      box(4, 6.39, 8.8, 10, 0.16, 0.16, ink)
      for (const x of [0, 3.3]) {
        box(x, 4.95, 8.8, 0.59, 1.5, 0.38, ink)
        for (let l = 0; l < 3; l++)
          box(x, 6.15 - l * 0.45, 8.8, 0.3, 0.31, 0.41, [0xfe5634, 0x976536, 0x34dd9c][l])
      }
    }
    if (zid === 1) {
      for (let x = 14; x < 72; x += 3.4)
        for (const z of [8.15, S - 8.15]) box(x, 0.11, z, 0.19, 0.86, 0.19, '#30394a')
    }
    if (zid === 2) {
      for (const z of [9, 73])
        for (let t = 0; t < 12; t++)
          box(31 + t * 1.25, 3.1, z - 0.4, 1.24, 0.21, 2.5, t % 2 ? '#ebc37a' : '#dd5129')
    }
    if (zid === 4) {
      for (let k = 0; k < 21; k++) box(10 + k * 3.1, 0.15, 7.7, 3.1, 0.45, 0.5, k % 2 ? ink : '#fdaf3b')
    }
    box(tile, -0.07, tile, S - 15, 0.2, S - 15, '#b1a39a')
    for (let u = 10; u < S - 9; u += 3.1) {
      box(u, 0.132, 9.7, 0.035, 0.008, 4.3, '#857f80')
      box(9.7, 0.132, u, 4.3, 0.008, 0.035, '#857f80')
    }
    box(tile, 0.14, 11.2, S - 21, 0.01, 1.8, '#857878')
    box(10.8, 0.14, tile, 1.2, 0.01, S - 21, '#8a827e')
    const outside = i < 0 || j < 0 || i >= 16 || j >= 16
    const n = zid === 3 ? 3 : zid === 4 ? 3 : 6
    const span = (S - 24) / n
    const tall = zid === 3,
      warehouse = zid === 4
    const maxH = outside ? 34 : tall ? 33 + r() * 28 : warehouse ? 9 : 11 + r() * 4
    box(tile, 0, tile, S - 24, maxH, S - 24, tall ? '#5e7089' : '#994e3d')
    for (let face = 0; face < 4; face++) {
      const a = face % 2,
        flip = face >= 2
      const planar = (x, y, z, w, h, d, hex) => {
        const cross = flip ? S - z : z
        if (a) box(cross, y, x, d, h, w, hex)
        else box(x, y, cross, w, h, d, hex)
      }
      for (let q = 0; q < n; q++) {
        const from = 12 + span * q,
          to = from + span
        const bias = a ? 0 : 0.03
        const wall = !tall && i === 3 && j === 4 && q === 5 ? 1 : Math.floor(r() * 8)
        const tex = tall ? 6 + Math.floor(r() * 2) : warehouse ? 5 : wall % 4
        const storefront = i === 3 && j === 4 && q === 5 ? 9 : 8 + ((q * 3 + i * 5 + j * 7 + face + 800) % 8)
        const fill = tall ? Math.floor(3 + r() * 4) : warehouse ? 1 : 1 + (r() > 0.77 ? 1 : 0)
        const height = 7.65 + fill * (tall ? 14 : warehouse ? 7 : 8.1)
        const tint = [0.75, 0.62, 1, 0.91][face]
        const banner = (lo, hi, num) => {
          const at = (u, y) =>
            a ? [flip ? S - 11.87 : 11.87, y, u] : [u, y, flip ? S - 11.87 - bias : 11.87 + bias]
          const inv = (!a && !flip) || (a && flip),
            left = inv ? to : from,
            right = inv ? from : to
          walls.quad(at(left, lo), at(right, lo), at(right, hi), at(left, hi), '#ffffff', num, tint)
        }
        const baseY = tall ? 7.8 : 7.62
        banner(0.13, baseY, storefront)
        for (let l = 0; l < fill; l++)
          banner(baseY + (l * (height - baseY)) / fill, baseY + ((l + 1) * (height - baseY)) / fill, tex)
        planar(from + span / 2, baseY - 0.04, 11.78, span, 0.145, 0.45, '#f6d3a1')
        for (let j = 0; j < 3; j++) {
          const u = from + span * (0.163 + 0.333 * j)
          for (let row = 0; row < (tall ? 1 : fill * 2); row++) {
            const level = baseY + row * 4.04 + 1.12
            planar(u, level, 11.72, span * 0.22, 0.157, 0.48, '#dbc5a0')
            if (!tall && j % 2 === 0) {
              planar(u, level + 0.14, 11.64, span * 0.187, 0.21, 0.56, '#4e6739')
              for (let a = 0; a < 6; a++)
                planar(u + (a - 3) * 0.23, level + 0.32, 11.51, 0.155, 0.1, 0.23, a % 2 ? '#ffab42' : '#f66a46')
            }
          }
        }
        planar(from + span / 2, height, 11.8, span + 0.08, 0.35, 0.68, ink)
        planar(from + span / 2, height + 0.35, 12, span + 0.1, 0.22, 0.74, '#eac395')
        if (r() > 0.52) planar(from + 0.28, 0, 11.72, 0.17, height, 0.17, '#333345')
        if (r() > 0.7) planar(from + span * 0.5, height + 0.46, 15, span * 0.5, 1.8, 4, '#7f7b74')
        if (q % 2 === 0) {
          planar(from + 3, 0.2, 11.4, 4, 0.18, 0.9, ink)
          planar(from + 3, 0.36, 11.4, 3.86, 0.57, 1, '#cdbeaa')
          planar(from + 3, 0.89, 11.4, 3.9, 0.6, 0.97, '#486143')
        }
      }
    }
    for (const [x, z] of [
      [8.5, 8.5],
      [S - 8.5, S - 8.5],
    ]) {
      box(x, 0.1, z, 0.37, 0.85, 0.37, ink)
      box(x, 0.9, z, 0.135, 5.65, 0.135, '#172439')
      box(x, 6.46, z, 1.25, 0.12, 0.3, ink)
      box(x, 6.1, z, 0.73, 0.4, 0.28, '#ffd38a')
      box(x, 4.5, z, 2.1, 0.43, 0.09, '#216c6f')
      box(x, 3.8, z, 0.09, 0.43, 1.75, '#216c6f')
      box(x + 1.5, 0.1, z, 0.38, 0.8, 0.38, '#c44236')
      box(x + 1.5, 0.91, z, 0.46, 0.17, 0.46, '#fdb74f')
    }
    const planted = []
    for (const [k, [x, z]] of [
      [14, 9.4],
      [50, 9.4],
      [9.4, 24],
      [S - 9.4, 18],
      [9.4, 57],
      [S - 9.4, 66],
    ].entries()) {
      if (zid === 4 && k > 1) continue
      planted.push([x, 0.07, z, 6.2 + r() * 3.5, k * 0.64, r() > 0.38 ? '#bfe593' : '#ffc48a'])
      box(x, 0.13, z, 1.46, 0.095, 1.46, '#574438')
    }
    if (zid === 0 || zid === 2) {
      festival(solids, 17)
      festival(solids, 45)
    }
    // Elevated rail across Brickside. A continuous run of beams leaves the street playable underneath.
    if (j === 3 && i < 8) {
      for (const z of [-5.6, 5.6]) {
        box(tile, 8, z, S, 1, 0.47, '#34465a')
        box(tile, 9, z, S, 0.23, 0.7, '#c88849')
        for (let x = 12; x < S - 8; x += 21) {
          box(x, 0, z, 0.51, 8, 0.55, '#3f5563')
          box(x, 6.3, z, 0.7, 1.7, 0.74, '#b4763d')
        }
      }
      for (let u = 0; u < 82; u += 2) box(u, 8.26, 0, 0.44, 0.45, 11.5, '#425465')
    }
    if (zid === 4 && (i + j) % 3 === 0) {
      box(tile, 4, 19, 1.6, 24, 1.8, '#d96423')
      box(tile, 27.5, 19, 48, 1.5, 1.8, '#ffa12e')
      box(tile + 17, 17, 19, 0.14, 11, 0.15, ink)
      box(tile + 17, 14.1, 19, 7, 3, 3, '#337978')
    } else if (r() > 0.31) {
      for (const a of [-2, 2]) for (const b of [-2, 2]) box(24 + a, maxH, 24 + b, 0.27, 7, 0.27, ink)
      for (const [h, w] of [
        [0, 6],
        [0.35, 6.4],
        [4, 6.4],
        [4.35, 6],
        [5, 5],
        [5.8, 3],
        [6.35, 1],
      ])
        box(24, maxH + 6 + h, 24, w, h === 0.35 ? 3.65 : 0.67, w, h === 0.35 ? '#9d6041' : ink)
    }
    const street = road.mesh(this.street)
    street.castShadow = false
    group.add(solids.mesh(this.solid), walls.mesh(this.facade), street)
    const planting = planted
    for (let lane = 0; lane < 2; lane++)
      for (let j = 0; j < 4; j++) {
        const u = 16 + j * 16 + r() * 4
        planting.push([
          lane ? 8.5 : u,
          0,
          lane ? u : 8.5,
          6.4 + r() * 2.6,
          r() * 3.14,
          r() > 0.5 ? '#ffdd8b' : '#a6d5a9',
        ])
      }
    group.add(trees(planting))
    return group
  }
}
export function makeLab(s) {
  const group = new T.Group(),
    b = new Batch()
  b.box(40, -0.5, 40, 85, 0.5, 85, '#253454')
  const r = random(s.seed)
  for (let i = -4; i < 9; i++)
    for (let j = -4; j < 9; j++) {
      if (i >= 0 && j >= 0 && i <= 4 && j <= 4) continue
      const h = 8 + r() * 38
      b.box(i * 20, -h - 5, j * 20, 17, h, 17, '#101a32')
      b.box(i * 20, -6, j * 20, 14, 1.45, 14, '#2c4465')
      for (let z = 0; z < 4; z++)
        b.box(i * 20 - 6 + z * 4, -4.5, j * 20, 2, 0.1, 12, r() > 0.8 ? '#ff9a51' : '#405673')
    }
  b.box(40, -21, 40, 380, 1, 380, '#152038')
  for (let z = 0; z < s.walls.length; z++)
    for (let x = 0; x < s.walls.length; x++) {
      b.plane(x * 5, 0.005, z * 5, 4.9, 4.9, '#334564')
      if (s.walls[z][x]) {
        b.box(x * 5, 0, z * 5, 5, 1.92, 5, '#19233d')
        b.box(x * 5, 1.92, z * 5, 4.95, 0.14, 4.95, '#597094')
        b.box(x * 5, 2.06, z * 5, 4.74, 0.08, 4.74, '#203255')
        b.box(x * 5, 2.16, z * 5, 2.2, 0.02, 0.14, (x + z) % 4 ? '#3a5471' : '#33f3ef')
      } else b.plane(x * 5, 0.024, z * 5, 0.23, 0.23, '#6c92ab')
    }
  group.add(b.mesh(new T.MeshBasicMaterial({ vertexColors: true })))
  return group
}
