import * as T from '../vendor/three.js'
import { hubs, pickups } from './frequency.js'
import { marketMood } from './market.js'
import { trees, time, sheet } from './surfaces.js'
import { receiveCityLight } from './citylight.js'
import { pavement, festival, streetFurniture } from './atmosphere.js'
import { train, railway, bellTower, setClock } from './brickside-landmarks.js'
import { S, block, random } from './city.js'
import {
  shopfrontMaterial,
  finishRowhomes,
  walls,
  windows,
  lettering,
  blades,
  blooms,
  hatch,
  marketSign,
  openSigns,
  districtBanner,
} from './brickside-art.js'

const ink = '#162238'
let paint
export async function loadBrick() {
  if (!paint)
    paint = new T.TextureLoader()
      .loadAsync(sheet('frontages'))
      .catch(() => new T.TextureLoader().loadAsync('./assets/frontages.webp'))
      .catch((e) => {
        paint = null
        throw e
      })
  return paint
}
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
  effects = []
  quad(a, b, c, d, hex, tex = -1, power = 1) {
    const j = this.positions.length / 3,
      q = color(hex)
    this.positions.push(...a, ...b, ...c, ...d)
    for (let i = 0; i < 4; i++) this.colors.push(q.r * power, q.g * power, q.b * power)
    if (Array.isArray(tex)) {
      const [u, v, U, V] = tex
      this.uv.push(u, v, U, v, U, V, u, V)
    }
    this.index.push(j, j + 1, j + 2, j, j + 2, j + 3)
  }
  box(x, y, z, w, h, d, hex, glow = false) {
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
    if (glow) {
      const end = this.positions.length / 3
      for (let i = end - 20; i < end; i++) this.effects[i] = 2
    }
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
    if (mat.userData.furniture) {
      // A sparse feature mask keeps the many ordinary wall vertices at zero.
      const effects = new T.Float32BufferAttribute(this.positions.length / 3, 1)
      for (let i = 0; i < this.effects.length; i++) if (this.effects[i]) effects.setX(i, this.effects[i])
      g.setAttribute('effect', effects)
    }
    g.setIndex(this.index)
    g.computeVertexNormals()
    const m = new T.Mesh(g, mat)
    m.castShadow = true
    m.receiveShadow = true
    return m
  }
}

// The five walk-up markets keep a prop-free strip for the stalls and their customers.
const markets = hubs.map(({ shop }) => [Math.floor(shop.x / S), Math.floor(shop.z / S)])
const clearances = [...pickups, ...hubs.flatMap(({ tape, relay }) => [tape, relay])]
const marketBlock = (i, j) => markets.some(([x, z]) => x === i && z === j)
const shopTypes = [
  [4, 2, 1, 5, 3, 6, 0, 7],
  [0, 1, 5, 6, 3, 2, 7, 1],
  [4, 6, 7, 0, 2, 3, 4, 6],
  [2, 3, 2, 2, 1, 2, 1, 2],
  [2, 3, 3, 2, 1, 2, 3, 3],
]
const roofs = ['#245143', '#8f3135', '#21495d', '#966237', '#ca572f', '#1c534c', '#a13734', '#273e59']
const granite = '#bdb4a5'
const iron = '#263542'
const span = S - 24
const center = S / 2

// Face-local u increases toward the viewer's right. Depth increases into the shop.
// Keeping one winding on every facade also keeps the lettering readable on all four streets.
function facade(solids, art, face, district, i, j, detail, rng, layers, mood) {
  const point = [
    (u, y, d) => [S - u, y, d],
    (u, y, d) => [S - d, y, S - u],
    (u, y, d) => [u, y, S - d],
    (u, y, d) => [d, y, u],
  ][face]
  function bar(u, y, depth, w, h, d, tint) {
    const [x, , z] = point(u, y, depth)
    solids.box(x, y, z, face % 2 ? d : w, h, face % 2 ? w : d, tint)
  }
  function panel(mid, y, d, width, height, tex, tint = '#ffffff') {
    const l = mid - width * 0.5,
      r = mid + width * 0.5
    art.quad(point(l, y, d), point(r, y, d), point(r, y + height, d), point(l, y + height, d), tint, tex)
  }
  const tower = district === 3,
    dock = district === 4
  const lots = (tower || dock) && !marketBlock(i, j) ? 6 : 8,
    w = span / lots,
    base = tower || dock ? 5.3 : 4.46
  const level = tower || dock ? 7.9 : 6.6
  for (let q = 0; q < lots; q++) {
    const start = 12 + w * q,
      end = start + w,
      mid = start + w * 0.5
    const market = marketBlock(i, j) && ((face === 3 && q === lots - 1) || (face === 2 && q === 0))
    const dough = i === 3 && j === 4 && ((face === 1 && q === 0) || (face === 2 && q === lots - 1))
    const signIndex = (i * 7 + j * 3 + face * 5 + q * 3 + 256) % 8
    const sign = market ? marketSign[district] : lettering[district * 8 + (dough ? 0 : signIndex)]
    const type = market ? [5, 0, 2, 2, 3][district] : dough ? 4 : shopTypes[district][signIndex]
    const top = tower ? 2 : dock ? 3 : type
    const finish = tower || dock ? '#b8c2c7' : type === 5 || type === 7 ? '#ead4af' : granite
    const count = layers + (dock ? 0 : rng() > 0.7 ? (tower ? 2 : 1) : 0)
    const roof = base + count * level,
      projected = !tower && !dock && type !== 2
    const tint = ['#fffaf3', '#f2f4ff', '#ffefd6', '#fffcf6'][Math.floor(rng() * 4)]
    if (count > layers) {
      // Return walls close the stepped skyline at each party wall.
      bar(
        mid,
        base + layers * level - 0.01,
        15,
        w,
        (count - layers) * level,
        6,
        tower ? '#4d6476' : '#79463b',
      )
      for (let floor = layers; floor < count; floor++) {
        const lo = base + floor * level,
          hi = lo + level
        art.quad(
          point(end, lo, 18.02),
          point(start, lo, 18.02),
          point(start, hi, 18.02),
          point(end, hi, 18.02),
          '#decbb8',
          walls[top],
        )
      }
      for (const dir of [-1, 1]) {
        const u = mid + dir * (w * 0.5 + 0.01)
        for (let floor = layers; floor < count; floor++) {
          const lo = base + floor * level,
            hi = lo + level,
            a = dir > 0 ? 12 : 18,
            b = dir > 0 ? 18 : 12
          art.quad(point(u, lo, a), point(u, lo, b), point(u, hi, b), point(u, hi, a), '#e8e5e0', walls[top])
        }
      }
    }
    if (detail && type !== 2) {
      // Recess the entrance inside the two display windows. The jambs are solid
      // geometry, so the depth remains legible when looking along the shops.
      const [u, v, U, V] = windows[type]
      const left = 0.338,
        right = 0.662
      for (const [a, b, d] of [
        [0, left, 11.78],
        [left, right, 11.98],
        [right, 1, 11.78],
      ]) {
        panel(
          start + w * (a + b) * 0.5,
          0.12,
          d,
          w * (b - a),
          base - 0.12,
          [u + (U - u) * a, v, u + (U - u) * b, V],
          tint,
        )
      }
      for (const offset of [left, right])
        bar(start + w * offset, 0.13, 11.87, 0.065, base - 0.14, 0.31, roofs[type])
      bar(mid, 0.13, 11.79, w * (right - left), 0.072, 0.42, '#736655')
      bar(mid, 2.58, 11.86, w * (right - left), 0.095, 0.28, roofs[type])
    } else panel(mid, 0.115, 11.94, w, base - 0.115, windows[type], tint)
    for (let floor = 0; floor < count; floor++)
      panel(mid, base + floor * level, 11.94, w, level, walls[top], tint)

    // Limestone coping and one continuous reveal instead of hundreds of small floating sills.
    bar(mid, roof - 0.13, 11.79, w, 0.26, 0.58, finish)
    if (!detail) continue
    bar(start + 0.055, 0.13, 11.89, 0.15, roof - 0.25, 0.25, type === 2 ? iron : finish)
    if (q === lots - 1) bar(end - 0.044, 0.13, 11.846, 0.189, roof - 0.25, 0.269, finish)
    bar(mid, base - 0.04, 11.78, w, 0.15, 0.42, finish)
    if (tower) {
      bar(mid, base, 11.83, 0.15, roof - base, 0.33, iron)
      for (let f = 1; f < count; f++) bar(mid, base + f * level, 11.86, w, 0.22, 0.24, iron)
    } else if (!dock && type === 0) {
      // Recessed balcony fronts on the red brick Victorians.
      for (const u of [mid - w * 0.225, mid + w * 0.225]) {
        bar(u, base + 0.22, 11.59, 2.42, 0.16, 0.8, '#775545')
        bar(u, base + 1.11, 11.24, 2.42, 0.065, 0.065, iron)
        for (let k = -3; k <= 3; k++) bar(u + 0.35 * k, base + 0.38, 11.24, 0.039, 0.74, 0.04, iron)
      }
    }
    const shade = market ? ['#115e61', '#98382b', '#364672'][mood?.faction ?? 0] : roofs[type]
    const height = base - 1.36
    if (projected) {
      const l = start + 0.22,
        r = end - 0.22
      solids.quad(
        point(l, height, 10.72),
        point(r, height, 10.72),
        point(r, height + 0.59, 11.94),
        point(l, height + 0.59, 11.94),
        shade,
        -1,
        1.2,
      )
      // Tuck the underside in shadow when seen from pavement level.
      solids.quad(
        point(r, height, 10.72),
        point(l, height, 10.72),
        point(l, height + 0.59, 11.94),
        point(r, height + 0.59, 11.94),
        shade,
        -1,
        0.47,
      )
      bar(mid, height - 0.22, 10.75, w - 0.44, 0.23, 0.07, shade)
      bar(mid, height - 0.22, 10.705, w - 0.44, 0.032, 0.03, '#ffe1a5')
      if (district === 2 || dough) {
        const section = (r - l) / 15
        for (let k = 1; k < 15; k += 2) {
          const edge = l + k * section
          solids.quad(
            point(edge, height + 0.01, 10.709),
            point(edge + section, height + 0.01, 10.709),
            point(edge + section, height + 0.601, 11.93),
            point(edge, height + 0.601, 11.93),
            '#f4dba3',
          )
          solids.quad(
            point(edge, height - 0.205, 10.69),
            point(edge + section, height - 0.205, 10.69),
            point(edge + section, height + 0.01, 10.69),
            point(edge, height + 0.01, 10.69),
            '#d9b989',
          )
        }
      }
      for (const [u, v] of [
        [l, l + 0.035],
        [r, r - 0.035],
      ]) {
        solids.quad(
          point(u, height - 0.19, 10.72),
          point(u, height - 0.19, 11.94),
          point(u, height + 0.59, 11.94),
          point(u, height, 10.72),
          shade,
        )
        solids.quad(
          point(v, height, 10.72),
          point(v, height + 0.59, 11.94),
          point(v, height - 0.19, 11.94),
          point(v, height - 0.19, 10.72),
          shade,
        )
      }
    }
    if (detail && dock && !market && q % 2 === 0) {
      bar(mid, 0.12, 11.62, w - 0.43, 3.81, 0.22, '#475865')
      for (let k = 0; k < 16; k++) {
        const y = 0.27 + k * 0.228
        solids.quad(
          point(start + 0.24, y, 11.48),
          point(end - 0.24, y, 11.48),
          point(end - 0.24, y + 0.038, 11.48),
          point(start + 0.24, y + 0.038, 11.48),
          '#273542',
        )
      }
      bar(mid, 3.92, 11.37, w - 0.32, 0.24, 0.71, '#b57642')
      bar(mid, 0.18, 11.43, w - 0.36, 0.14, 0.19, '#1a2934')
      for (const d of [-1, 1]) {
        const u = mid + d * (w * 0.5 - 0.59)
        bar(u, 0.17, 11.19, 0.22, 1.2, 0.25, '#ffc051')
        bar(u, 0.91, 11.18, 0.24, 0.17, 0.27, ink)
      }
    }
    const signY = projected ? height + 0.54 : base - 0.91
    const width = market ? 3.85 : 3.12,
      h = market ? 0.94 : 0.73
    bar(mid, signY - 0.04, 11.59, width + 0.1, h + 0.08, 0.36, '#352a25')
    panel(mid, signY, 11.399, width, h, sign)
    if (market && mood && !mood.open) {
      // Corrugated shutters close over the door, but leave the market kiosk accessible.
      bar(mid, 0.203, 11.68, w * 0.32, 2.47, 0.16, '#263b4e')
      for (let k = 0; k < 18; k++) bar(mid, 0.23 + 0.134 * k, 11.59, w * 0.32, 0.031, 0.03, '#6e7e82')
      bar(mid, 0.183, 11.59, w * 0.33, 0.087, 0.13, '#152538')
    }
    if (market || dough) {
      for (const dir of [-1, 1]) {
        const u = mid + dir * 1.57
        bar(u, 2.72, 11.54, 0.07, 0.058, 0.52, ink)
        bar(u, 2.65, 11.28, 0.19, 0.12, 0.2, iron)
        const [x, , z] = point(u, 2.45, 11.28)
        solids.box(x, 2.45, z, 0.14, 0.2, 0.14, '#ffd987', true)
        bar(u, 2.43, 11.28, 0.18, 0.035, 0.18, iron)
      }
    }
    if ((market && face === 3) || (!market && !dough && q % 3 === 1)) {
      // Enamel blade, readable from either direction along the block.
      const u = end - 0.54,
        y = height + 0.65,
        out = market ? 9.27 : 9.97
      const H = market ? 0.67 : 0.49
      bar(u, y + H + 0.11, (11.97 + out) * 0.5, 0.07, 0.08, 12.15 - out, iron)
      bar(u, y - 0.05, (11.78 + out) * 0.5, 0.11, H + 0.21, 11.84 - out, iron)
      for (const dir of [-1, 1]) {
        const at = u + 0.062 * dir,
          a = dir > 0 ? out : 11.78,
          b = dir > 0 ? 11.78 : out
        art.quad(point(at, y, a), point(at, y, b), point(at, y + H, b), point(at, y + H, a), '#ffffff', sign)
      }
    }
    if (market && mood && face === 3) {
      const midDepth = 10.14
      const u = end - 0.54
      bar(u, height + 0.18, midDepth, 0.115, 0.41, 1.66, iron)
      for (const dir of [-1, 1]) {
        const at = u + 0.063 * dir,
          left = midDepth - 0.81 * dir,
          right = midDepth + 0.81 * dir
        art.quad(
          point(at, height + 0.19, left),
          point(at, height + 0.19, right),
          point(at, height + 0.58, right),
          point(at, height + 0.58, left),
          '#ffffff',
          openSigns[mood.open ? 1 : 0],
          1.35,
        )
      }
      bar(u, height + 0.53, midDepth, 0.055, 0.17, 0.12, iron)
    }
    if (!dock && !tower && (q + face) % 2 === 0) {
      // The box sits just under the upstairs sill and leaves the pedestrian path clear.
      const u = mid + (type === 0 || type === 1 || type === 3 ? w * 0.22 : 0)
      const h = base + (type > 3 ? 0.31 : 0.39)
      bar(u, h, 11.73, 1.86, 0.24, 0.45, '#83503d')
      panel(u, h + 0.13, 11.47, 2.08, 0.72, blooms[q % 3])
    }
  }
}

function plant(solids, art, x, z, side, variety) {
  const box = (y, w, h, d, color) => solids.box(x, y, z, side ? d : w, h, side ? w : d, color)
  box(0.13, 1.77, 0.11, 0.61, iron)
  box(0.24, 1.91, 0.39, 0.72, '#ac8870')
  box(0.63, 1.97, 0.075, 0.76, '#cda581')
  box(0.704, 1.82, 0.022, 0.63, '#49322b')
  const at = (u, y, v) => (side ? [x + v, y, z + u] : [x + u, y, z + v])
  for (const dir of [1, -1]) {
    const d = dir * 0.31
    // The two broad faces lean slightly inward; crossed tops close the box from above.
    const l = side ? dir : -dir
    art.quad(
      at(l, 0.66, d),
      at(-l, 0.66, d),
      at(-l, 1.44, -d * 0.2),
      at(l, 1.44, -d * 0.2),
      '#ffffff',
      blooms[variety],
    )
  }
}

function corner(solids, art, x, z, row, col, district) {
  const box = (y, w, h, d, color, glow) => solids.box(x, y, z, w, h, d, color, glow)
  for (const [y, w, h] of [
    [0.13, 0.41, 0.21],
    [0.34, 0.27, 0.53],
    [0.87, 0.32, 0.067],
    [0.937, 0.147, 3.88],
    [4.81, 0.26, 0.12],
    [4.93, 0.37, 0.1],
  ])
    box(y, w, h, w, iron)
  box(5.03, 0.36, 0.53, 0.36, '#ffdf9b', true)
  box(5.56, 0.58, 0.1, 0.58, iron)
  box(5.66, 0.41, 0.16, 0.41, iron)
  box(5.82, 0.13, 0.16, 0.13, '#b08950')
  for (const [cross, index] of [
    [false, row],
    [true, 17 + col],
  ]) {
    if (index < 0 || index >= blades.length) continue
    const y = cross ? 3.35 : 3.87
    box(y, cross ? 0.19 : 2.01, 0.47, cross ? 2.01 : 0.19, '#213f47')
    for (const dir of [1, -1]) {
      const p = (u, v) =>
        cross ? [x + dir * 0.102, y + v, z - u * dir] : [x + u * dir, y + v, z + dir * 0.102]
      art.quad(p(-1, 0), p(1, 0), p(1, 0.47), p(-1, 0.47), '#ffffff', blades[index])
    }
  }
  if (district === 0) {
    solids.box(x + 0.53, 3.13, z, 1.14, 0.05, 0.05, iron)
    for (const dir of [-1, 1]) {
      const p = (u, v) => [x + 0.59 + u * dir, 1.82 + v, z + dir * 0.15]
      art.quad(p(-0.46, 0), p(0.46, 0), p(0.46, 1.32), p(-0.46, 1.32), '#fff8df', districtBanner)
    }
  }
}

function streamCell(coordinate, previous) {
  return previous !== undefined && Math.abs(coordinate - (previous + 0.5) * S) < S * 0.5 + 11
    ? previous
    : Math.floor(coordinate / S)
}

export class Blocks {
  constructor(parent) {
    this.parent = parent
    this.blocks = new Map()
    this.solid = receiveCityLight(streetFurniture(), 'trim')
    this.street = receiveCityLight(pavement(), 'street')
  }
  release(block) {
    this.parent.remove(block)
    for (const mesh of block.children) {
      if (mesh.isInstancedMesh) mesh.dispose()
      mesh.geometry.dispose()
    }
  }
  clean() {
    this.blocks.forEach((block) => this.release(block))
    this.blocks.clear()
    if (this.el) {
      this.el.removeFromParent()
      this.el.geometry.dispose()
      this.el = null
    }
    this.I = this.J = undefined
    this.last = ''
  }
  update(p, night, small, _zone, state) {
    // A road straddles two cells. Give the streaming boundary enough hysteresis
    // that dodging or driving around a center line never churns the same blocks.
    const I = streamCell(p.x, this.I),
      J = streamCell(p.z, this.J)
    this.I = I
    this.J = J
    this.facade ??= receiveCityLight(shopfrontMaterial(this.art), 'facade')
    finishRowhomes(this.facade)
    const radius = small ? 2 : 3
    if (Math.abs(J - 3) <= radius && Math.abs(p.z - 3 * S) < 185) {
      if (!this.el) {
        this.el = train(new Batch(), this.solid)
        this.parent.add(this.el)
      }
      this.el.visible = true
      this.el.position.set(((time.value * 14 + 8 * S) % (24 * S)) - 4 * S, 9.04, 3 * S - 2.45)
    } else if (this.el) this.el.visible = false
    const near =
      state?.frequency && state.save?.frequency?.market
        ? markets.findIndex(([x, z]) => Math.abs(x - I) <= 1 && Math.abs(z - J) <= 1)
        : -1
    const mood = near < 0 ? null : marketMood(state.save, near)
    const mode = mood ? 1 + mood.faction * 2 + Number(!!mood.open) : 0
    const signature = [I, J, night, small, mode].join('/')
    const minutes = (state?.frequency ? state.save?.frequency?.market?.clock : state?.day) ?? 0
    if (this.last === signature) {
      setClock(this.blocks.get('3:3')?.children[0], minutes)
      return
    }
    this.last = signature
    // Keep detailed blocks through the first intersection. Distant blocks use
    // identical lots, heights and cladding with their small hardware omitted.
    for (const [key, group] of this.blocks) {
      const { i, j, detail } = group.userData
      const distance = Math.max(Math.abs(i - I), Math.abs(j - J))
      const needsDetail = distance <= 1
      if (
        distance > radius ||
        detail !== needsDetail ||
        (marketBlock(i, j) && detail && mode !== group.userData.mode)
      ) {
        this.release(group)
        this.blocks.delete(key)
      }
    }
    for (let i = I - radius; i <= I + radius; i++)
      for (let j = J - radius; j <= J + radius; j++) {
        const key = i + ':' + j
        if (this.blocks.has(key)) continue
        const detail = Math.max(Math.abs(i - I), Math.abs(j - J)) <= 1
        const group = this.build(i, j, detail, mood)
        group.userData = { i, j, detail, mode }
        group.position.set(i * S, 0, j * S)
        this.parent.add(group)
        this.blocks.set(key, group)
      }
    setClock(this.blocks.get('3:3')?.children[0], minutes)
    this.solid.color.set(night ? 0x809ece : 0xfffbf4)
    this.street.userData.dark.value = night ? 1 : 0
  }
  build(i, j, detail, mood) {
    const rng = random((i + 154) * 27123 + (j + 81) * 192799)
    const solids = new Batch(),
      art = new Batch(),
      road = new Batch()
    const group = new T.Group(),
      district = block(i, j)
    const box = solids.box.bind(solids),
      rect = road.plane.bind(road)
    rect(center, -0.055, center, S, S, '#45454c')
    // The kerb and the walking surface meet the same heights the player controller uses.
    road.box(center, -0.055, center, S - 15, 0.185, S - 15, '#b7aea8')
    for (const axis of [0, 1]) {
      const line = (u, v, w, d, hex, y = -0.037) =>
        axis ? rect(v, y, u, d, w, hex) : rect(u, y, v, w, d, hex)
      for (const v of [-0.14, 0.14]) line(center, v, S - 24, 0.125, '#e6ac51')
      for (const v of [-6.45, 6.45]) line(center, v, S - 21, 0.12, '#eee5c9')
      for (const u of [9, S - 9]) for (let k = -5; k <= 5; k++) line(u, k * 1.14, 2.65, 0.57, '#e9dfc9')
      for (const v of [-4.7, 4.7]) for (let u = 15; u < S - 11; u += 6) line(u, v, 2, 0.09, '#9d9d9a')
      if (detail) {
        for (const v of [7.67, S - 7.67]) line(center, v, S - 16, 0.33, '#e0d7c9', 0.139)
        for (const u of [14, 36, 61]) {
          line(u, -7.12, 0.87, 0.5, '#1e2831', -0.026)
          for (let k = -3; k < 4; k++) line(u + 0.113 * k, -7.12, 0.038, 0.45, '#646260', -0.017)
        }
        for (const u of [8.93, S - 8.93])
          for (const v of [8.22, S - 8.22]) line(u, v, 1.52, 0.59, '#ad5637', 0.145 + axis * 0.004)
      }
    }
    if (detail) {
      const x = 2.8,
        z = 1.4
      art.quad(
        [x - 0.5, -0.035, z + 0.5],
        [x + 0.5, -0.035, z + 0.5],
        [x + 0.5, -0.035, z - 0.5],
        [x - 0.5, -0.035, z - 0.5],
        '#ffffff',
        hatch,
      )
    }
    const tower = district === 3,
      dock = district === 4
    const layers = tower ? 4 + Math.floor(rng() * 4) : 1
    const height = tower || dock ? 5.3 + 7.9 * layers : 11.06
    box(center, 0.11, center, span, height - 0.11, span, tower ? '#637687' : '#784437')
    for (let face = 0; face < 4; face++) facade(solids, art, face, district, i, j, detail, rng, layers, mood)
    if (detail) {
      corner(solids, art, 8.4, 8.38, j, i, district)
      if (!marketBlock(i, j)) corner(solids, art, S - 8.4, S - 8.38, j + 1, i + 1, district)
      for (const v of [8.22, S - 8.22]) {
        plant(solids, art, 26, v, false, 0)
        plant(solids, art, 57, v, false, 1)
      }
      for (const u of [22, 49]) plant(solids, art, S - 8.28, u, true, 2)
      plant(solids, art, 8.28, 22, true, 1)
      if (!marketBlock(i, j)) plant(solids, art, 8.28, 48, true, 0)
      // Cantilevered lights over alternating crossings.
      if ((i + j) % 2 === 0 && !marketBlock(i, j)) {
        box(8.4, 0.14, S - 8.4, 0.16, 6.35, 0.16, iron)
        box(3.24, 6.34, S - 8.4, 10.46, 0.15, 0.15, iron)
        for (const x of [-0.2, 3.7]) {
          box(x, 5.02, S - 8.4, 0.53, 1.4, 0.36, '#152433')
          for (let k = 0; k < 3; k++) {
            const lit = (i + j) % 4 === 0 ? k === 2 : k === 0
            box(
              x,
              6.04 - k * 0.418,
              S - 8.4,
              0.25,
              0.26,
              0.41,
              lit ? (k === 2 ? '#47edac' : '#ff5933') : '#4c3926',
              lit,
            )
          }
        }
      }
      if (district === 1) {
        for (let k = 12; k < 72; k += 5.3) {
          box(k, 0.13, 8.1, 0.14, 0.75, 0.14, iron)
          box(k, 0.88, 8.1, 0.18, 0.07, 0.18, '#c69d5c')
        }
      }
      if (district === 4) {
        for (let k = 0; k < 21; k++) box(10 + k * 3.1, 0.15, 7.75, 3.1, 0.39, 0.48, k % 2 ? ink : '#e2a63b')
      }
    }

    const planted = []
    for (const [x, z] of [
      [14, 8.5],
      [35, 8.5],
      [51, 8.5],
      [68, 8.5],
      [8.5, 15],
      [8.5, 32],
      [8.5, 54],
      [8.5, 68],
      [14, S - 8.5],
      [35, S - 8.5],
      [49, S - 8.5],
      [67, S - 8.5],
      [S - 8.5, 14],
      [S - 8.5, 33],
      [S - 8.5, 55],
      [S - 8.5, 66],
    ]) {
      if (dock && planted.length >= 5) break
      if (marketBlock(i, j) && ((x < 11 && z > 35) || (x < 16 && z > 70))) continue
      if (clearances.some((q) => Math.abs(q.x - i * S - x) < 1.9 && Math.abs(q.z - j * S - z) < 1.9)) continue
      planted.push([x, 0.23, z, 6.25 + rng() * 3.75, rng() * Math.PI, rng() > 0.32 ? '#d3eeac' : '#ffcd88'])
      if (detail) {
        box(x, 0.13, z, 1.36, 0.032, 1.36, '#3e3834')
        for (const d of [-0.51, -0.35, 0.35, 0.51]) box(x + d, 0.165, z, 0.071, 0.014, 1.23, '#615d50')
      }
    }
    if (detail && (district === 0 || district === 2)) {
      festival(solids, 17)
      festival(solids, 45)
    }
    if (j === 3) railway(solids, detail)
    if (i === 3 && j === 3) {
      bellTower(solids, art)
    } else if (dock && (i + j) % 3 === 0) {
      box(center, 4, 19, 1.6, 24, 1.8, '#d96423')
      box(center, 27.5, 19, 48, 1.5, 1.8, '#ffa12e')
      box(center + 17, 17, 19, 0.14, 11, 0.15, ink)
      box(center + 17, 14.1, 19, 7, 3, 3, '#337978')
    } else if (!tower && rng() > 0.42) {
      for (const a of [-2, 2]) for (const b of [-2, 2]) box(24 + a, height, 24 + b, 0.27, 7, 0.27, ink)
      for (const [h, w] of [
        [0, 6],
        [0.35, 6.4],
        [4, 6.4],
        [4.35, 6],
        [5, 5],
        [5.8, 3],
        [6.35, 1],
      ])
        box(24, height + 6 + h, 24, w, h === 0.35 ? 3.65 : 0.67, w, h === 0.35 ? '#9d6041' : ink)
    }
    const street = road.mesh(this.street)
    street.castShadow = false
    const trim = solids.mesh(this.solid),
      front = art.mesh(this.facade),
      garden = trees(planted)
    if (solids.hands) trim.userData.hands = solids.hands
    trim.castShadow = detail
    front.castShadow = false
    garden.castShadow = detail
    group.add(trim, front, street, garden)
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
      const u = x * 5,
        v = z * 5
      if (s.walls[z][x]) {
        b.box(u, 0, v, 5, 1.92, 5, '#19233d')
        b.box(u, 0.14, v, 5.03, 0.065, 5.03, '#338498')
        b.box(u, 1.92, v, 4.95, 0.14, 4.95, '#597094')
        b.box(u, 2.06, v, 4.74, 0.08, 4.74, '#203255')
        b.box(u, 2.14, v, 2.2, 0.03, 0.14, (x + z) % 4 ? '#3a5471' : '#44ded6', (x + z) % 4 === 0)
        for (const d of [-1, 1]) {
          b.box(u + 2.17 * d, 2.14, v, 0.18, 0.06, 4.62, '#526370')
          for (const e of [-1, 1]) {
            b.box(u + 1.86 * d, 2.14, v + 2.04 * e, 0.31, 0.04, 0.16, '#809292')
            b.plane(u + 2.15 * d, 2.211, v + 2.02 * e, 0.096, 0.096, '#15253b')
          }
        }
      } else {
        const floor = r() > 0.5 ? '#435671' : '#465972'
        for (const d of [-1, 1]) {
          b.plane(u + 1.235 * d, 0.004, v, 2.428, 4.9, floor)
          for (const e of [-1, 1]) {
            b.plane(u + 2.19 * d, 0.008, v + 2.14 * e, 0.17, 0.17, '#203851')
            b.plane(u + 2.19 * d, 0.013, v + 2.14 * e, 0.066, 0.066, '#8099aa')
          }
        }
        for (const [dx, dz] of [
          [0, -1],
          [0, 1],
          [-1, 0],
          [1, 0],
        ]) {
          if (!s.walls[z + dz]?.[x + dx]) continue
          b.plane(u + 2.34 * dx, 0.012, v + 2.34 * dz, dx ? 0.27 : 4.93, dz ? 0.27 : 4.93, '#243951')
          b.plane(u + 2.13 * dx, 0.019, v + 2.13 * dz, dx ? 0.056 : 3.6, dz ? 0.056 : 3.6, '#519eac')
        }
        b.plane(u, 0.024, v, 0.29, 0.29, '#6c92ab')
      }
    }
  group.add(b.mesh(streetFurniture()))
  return group
}
