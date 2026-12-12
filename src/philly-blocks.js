import { contained } from './region.js'

// Detail follows the street grid. Keep every service deck inside the actual
// footprint and below the flight clearance, even on narrow and L-shaped lots.
const grid = -0.16,
  sin = Math.sin(grid),
  cos = Math.cos(grid)
export function serviceDeck(units, building, top, setback) {
  const { minX, maxX, minZ, maxZ, polygon, salt, height } = building
  const w = Math.min(12, (maxX - minX) * 0.22),
    d = Math.min(13, (maxZ - minZ) * 0.19)
  const cx = (minX + maxX) / 2,
    cz = (minZ + maxZ) / 2
  function fits(x, z, halfW, halfD) {
    if (!contained(x, z, polygon)) return false
    for (const i of [-halfW, halfW])
      for (const j of [-halfD, halfD])
        if (!contained(x + cos * i + sin * j, z - sin * i + cos * j, polygon)) return false
    return true
  }
  const bay =
    (x, z) =>
    (u, y, v, width, h, depth, color, pitch = 0) =>
      units.push([
        x + cos * u + sin * v,
        top + y,
        z - sin * u + cos * v,
        width,
        h,
        depth,
        color,
        grid,
        0,
        pitch,
      ])
  const dark = '#34434d',
    steel = '#73838a',
    trim = '#bec1b9',
    brass = '#ab8f66'
  if (setback) {
    if (!fits(cx, cz, w, d)) return false
    const box = bay(cx, cz)
    const taper = height > 194
    const levels = taper ? 7 : 3
    const rise = (setback * (taper ? 0.79 : 1)) / levels
    for (let i = 0; i < levels; i++) {
      const width = 2 * w * (1 - (i / levels) * 0.81),
        depth = 2 * d * (1 - (i / levels) * 0.81)
      const h = i * rise
      box(0, h + rise * 0.5, 0, width, rise, depth, '#395366')
      box(0, h + rise - 0.24, 0, width + 0.44, 0.48, depth + 0.44, trim)
      for (const s of [-1, 1]) {
        box(width * 0.48 * s, h + rise * 0.5, 0, 0.66, rise, depth + 0.2, steel)
        box(0, h + rise * 0.5, depth * 0.48 * s, width + 0.22, rise, 0.66, steel)
      }
    }
    if (taper) {
      box(0, setback * 0.86, 0, 1.7, setback * 0.15, 1.7, steel)
      box(0, setback * 0.96, 0, 0.61, setback * 0.09, 0.61, trim)
    }
    return true
  }
  if (w < 2 || d < 2) return
  // Shorter buildings carry a single rooftop plant. Towers mix air handlers,
  // service penthouses, skylights and photovoltaic racks on a common grid.
  const count = height > 50 ? 9 : 1
  for (let k = 0; k < count; k++) {
    const u = (((k + 1) % 3) - 1) * (w + 2.5),
      v = (((Math.floor(k / 3) + 1) % 3) - 1) * (d + 2.5)
    const x = cx + cos * u + sin * v,
      z = cz - sin * u + cos * v
    if (!fits(x, z, w * 0.58, d * 0.58)) continue
    const box = bay(x, z)
    const style = k === 0 ? 0 : (k + Math.floor(17 * salt)) % 5
    if (style === 4) continue
    if (style === 1 || style === 2) {
      const panel = style === 2
      box(0, 0.12, 0, w + 0.44, 0.24, d + 0.44, dark)
      for (let j = -1; j <= 1; j++) {
        box(0, 0.47, (j * d) / 3, w, 0.16, d * 0.31, trim, panel ? 0.21 : 0)
        box(0, 0.56, (j * d) / 3, w * 0.97, 0.065, d * 0.283, panel ? '#273e55' : '#83a1af', panel ? 0.21 : 0)
      }
      for (let i = -2; i <= 2; i++) box((i * w) / 6, 0.63, 0, 0.085, 0.12, d, steel)
    } else {
      const h = style === 3 ? 3.11 : 1.74
      box(0, 0.12, 0, w + 0.63, 0.22, d + 0.55, dark)
      box(0, h * 0.5, 0, w, h, d, steel)
      box(0, h, 0, w + 0.2, 0.22, d + 0.2, trim)
      if (style === 3) {
        box(0, h + 0.18, 0, w - 0.4, 0.13, d - 0.45, steel)
        box(-w * 0.34, h * 0.38, d * 0.51, 1.4, h * 0.76, 0.24, dark)
        for (let j = 0; j < 3; j++) box(0.1 * w, h * (0.51 + 0.105 * j), d * 0.51, w * 0.46, 0.16, 0.22, dark)
      } else {
        box(0, h + 0.19, 0, w * 0.74, 0.16, d * 0.79, dark)
        for (let j = -3; j <= 3; j++) box(j * w * 0.091, h + 0.34, 0, 0.142, 0.15, d * 0.75, steel)
        box(0, h + 0.26, 0, w * 0.78, 0.11, 0.17, brass)
      }
    }
  }
}

const storefronts = [
  ['coffee', '#154438', ['LINDEN', 'JUNIPER', 'COFFEE', 'TEA ROOM']],
  ['tailor', '#6a2025', ['TAILORS', 'SARTORIA', 'ATELIER', 'CLOTHIERS']],
  ['hotel', '#173547', ['THE PENN', 'ARCADE', 'EXCHANGE', 'MARKET']],
  ['books', '#6e4024', ['BOOKS', 'EDITION', 'RECORDS', 'PRINTS']],
]

// Each shop is an individual bay. Rotate the canvas, fascias, hanging signs
// and trim into the outward direction of the source polygon.
export function shopRow(units, signs, x, z, yaw, width, base, seed, shops) {
  const a = Math.sin(yaw),
    b = Math.cos(yaw)
  const count = shops.length,
    span = width / count
  const box = (u, y, v, w, h, d, c, pitch = 0) =>
    units.push([x + b * u + a * v, base + y, z - a * u + b * v, w, h, d, c, yaw, 0, pitch])
  const metal = '#2a3438',
    gold = '#c2a367'
  for (let i = 0; i < count; i++) {
    const type = shops[i]
    const [finish, canvas, names] = storefronts[type - 1]
    const brand = names[(i + seed) % names.length]
    const overhead = type === 3
    const u = span * (i + 0.5) - width / 2
    const shade = overhead ? metal : canvas
    if (!overhead) {
      box(u, 3.77, 0.63, span - 0.35, 0.105, 1.46, shade, 0.36)
      box(u, 3.37, 1.29, span - 0.34, 0.31, 0.092, shade)
      box(u, 3.26, 1.34, span - 0.33, 0.034, 0.05, gold)
    } else {
      box(u, 3.72, 0.68, span - 0.21, 0.13, 1.37, metal)
      box(u, 3.66, 1.33, span - 0.24, 0.029, 0.11, gold)
    }
    if ((i + seed) % 3 === 2) continue
    const sy = overhead ? 4.21 : 4.4
    const sw = Math.min(span * 0.73, 4.58)
    box(u, sy, 0.086, sw + 0.19, 0.94, 0.225, shade)
    signs.push({
      x: x + b * u + a * 0.21,
      y: base + sy,
      z: z - a * u + b * 0.21,
      angle: yaw,
      name: brand,
      width: sw,
      height: 0.766,
      finish,
      oneSided: true,
    })
    if ((i + seed) % 3 === 0) {
      const p = u + span * 0.43
      box(p, 4.92, 1.05, 0.09, 0.085, 2.17, metal)
      for (const v of [0.42, 1.73]) box(p, 4.69, v, 0.052, 0.5, 0.052, gold)
      box(p, 4.34, 1.08, 0.16, 0.57, 1.91, metal)
      signs.push({
        x: x + b * p + a * 1.08,
        y: base + 4.34,
        z: z - a * p + b * 1.08,
        angle: yaw + Math.PI / 2,
        name: brand,
        width: 1.87,
        height: 0.525,
        finish,
      })
    }
  }
}

// A small, recognisable public square beside Market and 13th. Leave the
// pedestrian route along the curb open and keep props off the street network.
export function plaza(blocks, posts, foliage, labels, ground) {
  const cx = 143,
    cz = 20,
    yaw = -0.157,
    a = Math.sin(yaw),
    b = Math.cos(yaw)
  const at = (u, v) => [cx + b * u + a * v, cz - a * u + b * v]
  const metal = '#233744',
    stone = '#b5ab99',
    oak = '#995c39'
  const put = (u, y, v, w, h, d, c, pitch = 0) => {
    const [x, z] = at(u, v)
    blocks.push([x, ground(x, z) + y, z, w, h, d, c, yaw, 0, pitch])
  }
  for (const u of [-15, 0, 15]) {
    for (const v of [-15, 1, 17]) {
      const [x, z] = at(u, v)
      const y = ground(x, z)
      put(u, 0.17, v, 7.4, 0.52, 3.47, '#574f42')
      put(u, 0.5, v, 7.63, 0.18, 3.62, stone)
      put(u, 0.61, v, 7, 0.14, 3.19, '#55633c')
      foliage.push([x, y + 0.41, z, 10.6 + u * 0.11, v, '#bbd89b'])
      for (const i of [-2.36, 2.36]) {
        const [x, z] = at(u + i, v)
        foliage.push([x, y + 0.46, z, 2.08, (i + u) * 0.2, '#c6e387'])
      }
      for (const s of [-1, 1]) {
        put(u + s * 1.24, 0.2, v + 2.13, 0.135, 0.63, 0.62, metal)
        put(u + s * 1.24, 0.75, v + 1.92, 0.118, 0.74, 0.12, metal)
      }
      for (let j = 0; j < 4; j++) put(u, 0.52, v + 1.95 + j * 0.14, 3.7, 0.092, 0.114, oak)
      for (let j = 0; j < 3; j++) put(u, 0.72 + j * 0.15, v + 1.91, 3.7, 0.102, 0.092, oak)
    }
  }
  for (const u of [-7.5, 7.5])
    for (const v of [-8.2, 9.35]) {
      const [x, z] = at(u, v)
      const y = ground(x, z)
      const canopy = u * v > 0 ? '#b64430' : '#d7a342'
      posts.push([x, y + 1.5, z, 0.08, 3, 0.08, metal])
      posts.push([x, y + 2.71, z, 2.87, 0.79, 2.87, canopy])
      posts.push([x, y + 2.31, z, 2.96, 0.15, 2.96, '#f5d6a4'])
      posts.push([x, y + 0.89, z, 1.01, 0.089, 1.01, stone])
      for (const [i, j] of [
        [1, 0],
        [-1, 0],
        [0, -1],
        [0, 1],
      ]) {
        put(u + i * 1.35, 0.21, v + j * 1.35, 0.33, 0.42, 0.33, metal)
        put(u + i * 1.35, 0.5, v + j * 1.35, 0.54, 0.11, 0.54, oak)
      }
    }
  // Limestone paving is set just above the graded base terrain.
  for (let i = -3; i <= 3; i++)
    for (let j = -3; j <= 3; j++)
      put(i * 6.5, -0.08, j * 6.5, 6.46, 0.122, 6.46, (i + j) % 2 ? '#aeaaa0' : '#a59f93')
  // Blue Market Street subway entrance, set on the surveyed kiosk footprints.
  for (const [x, z] of [
    [118.54, 32.77],
    [156.36, 39.3],
    [194.5, 45.18],
  ]) {
    const y = ground(x, z)
    const put = (u, h, v, w, l, d, c) =>
      blocks.push([x + u * b + v * a, y + h, z - u * a + v * b, w, l, d, c, yaw])
    put(0, 4.01, 0, 9.88, 0.26, 2.98, metal)
    put(0, 3.79, 1.43, 9.74, 0.19, 0.08, '#c28839')
    put(0, 1.91, 1.29, 9.58, 3.91, 0.17, '#152933')
    for (let j = -3; j <= 3; j++) {
      put(j * 1.31, 1.71, 1.42, 1.22, 2.97, 0.126, j % 2 ? '#36515f' : '#2c444e')
      put(j * 1.31, 1.34, 1.51, 1.24, 0.085, 0.063, stone)
    }
    for (const s of [-1, 1]) put(s * 4.74, 2, 0, 0.21, 4.21, 2.92, metal)
    put(0, 3.56, 1.54, 5.64, 0.79, 0.17, '#203443')
    labels.push({
      x: x + 1.64 * a,
      y: y + 3.56,
      z: z + 1.64 * b,
      angle: yaw,
      width: 5.4,
      height: 0.68,
      name: 'M   •   MARKET STREET',
      finish: 'transit',
      oneSided: true,
    })
  }
}
