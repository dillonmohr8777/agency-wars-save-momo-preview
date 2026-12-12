import { S } from './city.js'
import { walls } from './brickside-art.js'

const center = S / 2
// The El crosses the whole playable grid. One buffered mesh carries three cars.
// Its wrap occurs beyond the camera fog on both sides of the playable area.
export function train(cars, material) {
  const box = cars.box.bind(cars)
  for (let k = -1; k <= 1; k++) {
    const x = k * 17.8
    box(x, 0.03, 0, 17.7, 0.63, 2.42, '#23323f')
    box(x, 0.66, 0, 17.36, 2.86, 3.1, '#c6c6be')
    box(x, 3.52, 0, 16.84, 0.19, 2.86, '#697783')
    box(x, 3.71, 0, 6.64, 0.33, 2.2, '#425464')
    box(x, 1.18, 0, 17.41, 0.26, 3.14, '#156486')
    box(x, 1.51, 0, 17.42, 0.12, 3.15, '#ea572f')
    for (const d of [-1, 1]) {
      box(x + d * 8.7, 1.88, 0, 0.09, 1.12, 2.61, '#17273b')
      box(x + d * 8.71, 0.97, 0.94, 0.11, 0.26, 0.28, '#ffdb94', true)
      box(x + d * 8.71, 0.97, -0.94, 0.11, 0.26, 0.28, '#ffdb94', true)
    }
    for (let n = -6; n <= 6; n++) {
      const u = x + n * 1.3,
        door = Math.abs(n) === 4
      if (door) {
        box(u, 0.67, 0, 1.26, 2.58, 3.18, '#44617a')
        box(u, 0.67, 0, 0.06, 2.58, 3.21, '#253c56')
      }
      box(u, 1.86, 0, 1.12, 1.11, 3.22, '#1e3046')
      box(u, 1.92, 0, 1.01, 0.93, 3.24, (n + k) % 4 ? '#c8bc92' : '#987c60', true)
      if ((n + k) % 3 === 0) box(u, 1.92, 0, 0.46, 0.57, 3.26, '#584943')
    }
  }
  const train = cars.mesh(material)
  train.name = 'Brickside El'
  return train
}

export function railway(solids, detail) {
  const box = solids.box.bind(solids)
  for (const dir of [-1, 1]) {
    const z = dir * 5.6
    box(center, 8, z, S, 1, 0.47, '#34465a')
    box(center, 8.99, z, S, 0.2, 0.7, '#b57a43')
    box(center, 7.9, z, S, 0.1, 0.7, '#223746')
    for (const x of [14, 32, 50, 68]) {
      box(x, -0.055, z, 0.46, 8.1, 0.48, '#3c5361')
      if (!detail) continue
      box(x, -0.045, z, 0.77, 0.56, 0.85, '#5f6262')
      box(x, 0.51, z, 0.63, 0.11, 0.73, '#aa733c')
      box(x, 6.65, z, 0.63, 1.35, 0.72, '#394f5a')
      for (const off of [-0.23, 0.23]) box(x + off, 0.57, z, 0.105, 6.21, 0.65, '#273e53')
      for (const side of [-1, 1]) {
        const v = z + side * 0.31
        const a = [x - 2.8, 8, v],
          b = [x - 2.25, 8, v],
          c = [x + 0.12, 5.96, v],
          d = [x - 0.29, 5.96, v]
        const e = [x + 0.29, 5.96, v],
          f = [x - 0.12, 5.96, v],
          g = [x + 2.25, 8, v],
          h = [x + 2.8, 8, v]
        for (const [A, B, C, D] of [
          [a, b, c, d],
          [e, f, g, h],
        ]) {
          if (side > 0) solids.quad(D, C, B, A, '#334b5e')
          else solids.quad(A, B, C, D, '#334b5e')
        }
      }
      box(x, 5.52, z, 0.51, 0.26, 0.66, '#c78035')
    }
    for (const rail of [1.62, 3.28]) box(center, 8.7, dir * rail, S, 0.33, 0.16, '#33495a')
    if (detail) for (let u = 2; u < S; u += 4) box(u, 7.99, z, 0.11, 1.06, 0.59, '#556876')
  }
  for (let u = 0; u < S; u += 2) box(u, 8.26, 0, 0.44, 0.45, 11.5, '#425465')
  for (const x of [14, 32, 50, 68]) {
    box(x, 7.47, 0, 0.62, 0.73, 11.4, '#2d4757')
    if (detail) for (const z of [-3.5, 3.5]) box(x, 7.33, z, 0.21, 0.15, 1.6, '#ffe6ad', true)
  }
}

const x = 61,
  z = 21,
  rise = -5.5
function onFace(side, u, y, d) {
  if (side === 0) return [x + u, y + rise, z + d]
  if (side === 1) return [x + d, y + rise, z - u]
  if (side === 2) return [x - u, y + rise, z - d]
  return [x - d, y + rise, z + u]
}
function hand(side, a, r) {
  const at = (angle, len) => onFace(side, Math.cos(angle) * len, 33.5 + Math.sin(angle) * len, 5.95)
  return [at(a - 0.054, r), at(a + 0.054, r), at(a + Math.PI - 0.61, 0.32), at(a + Math.PI + 0.61, 0.32)]
}

// The hands update with the save slot's city clock.
// Only 32 vertices move and the normals of the hands stay on the clock face.
export function setClock(tower, elapsed) {
  if (!tower) return
  const minute = Math.floor(elapsed) + 9 * 60
  if (tower.userData.minute === minute) return
  tower.userData.minute = minute
  const positions = tower.geometry.attributes.position
  positions.clearUpdateRanges()
  for (const [side, start] of tower.userData.hands.entries()) {
    let i = start
    for (const [period, length] of [
      [60, 2.66],
      [720, 2.02],
    ]) {
      const a = Math.PI * 0.5 - (2 * Math.PI * (minute % period)) / period
      for (const point of hand(side, a, length)) positions.setXYZ(i++, ...point)
    }
    positions.addUpdateRange(start * 3, 24)
  }
  positions.needsUpdate = true
}

// A copper belfry above the El is a visual bearing for the first market.
// Legs and face details ride in the existing block batches.
export function bellTower(stone, art) {
  const copper = '#397471',
    brass = '#c28850',
    limestone = '#d4c4ac'
  stone.hands = []
  const trim = (y, w, h, color) => stone.box(x, y + rise, z, w, h, w, color)
  trim(10, 14.95, 17.3, limestone)
  for (const dir of [-1, 1]) {
    for (const side of [-1, 1]) {
      stone.box(x + dir * 7.37, 11 + rise, z + side * 7.37, 0.72, 18, 0.72, limestone)
      stone.box(x + dir * 6.33, 28.86 + rise, z + side * 6.33, 1.23, 3.1, 1.23, limestone)
      stone.box(x + dir * 6.33, 31.96 + rise, z + side * 6.33, 1.42, 0.41, 1.42, brass)
    }
  }
  for (let side = 0; side < 4; side++) {
    const p = (u, y, d) => onFace(side, u, y, d)
    for (const shift of [-3.56, 3.56])
      for (const y of [11, 19.1]) {
        const q = (u, h) => p(u + shift, h + y, 7.52)
        art.quad(q(-3.51, 0), q(3.51, 0), q(3.51, 8), q(-3.51, 8), '#f5ebdc', walls[1])
      }
    const dial = (a, r, d) => p(Math.cos(a) * r, 33.5 + Math.sin(a) * r, d)
    for (let k = 0; k < 24; k++) {
      const a = (k * Math.PI) / 12,
        b = a + Math.PI / 12
      stone.quad(
        dial(a, 3.28, 5.73),
        dial(b, 3.28, 5.73),
        dial(b, 0.11, 5.73),
        dial(a, 0.11, 5.73),
        '#ffdda0',
      )
      const end = stone.positions.length / 3
      for (let v = end - 4; v < end; v++) stone.effects[v] = 2
      stone.quad(
        dial(a, 3.64, 5.73),
        dial(b, 3.64, 5.73),
        dial(b, 3.28, 5.73),
        dial(a, 3.28, 5.73),
        '#425156',
      )
      if (k % 2 === 0)
        stone.quad(
          dial(a - 0.047, 3, 5.84),
          dial(a + 0.047, 3, 5.84),
          dial(a + 0.047, 2.41, 5.84),
          dial(a - 0.047, 2.41, 5.84),
          '#363f41',
        )
    }
    stone.hands.push(stone.positions.length / 3)
    stone.quad(...hand(side, Math.PI * 0.5, 2.66), '#142637')
    stone.quad(...hand(side, Math.PI, 2.02), '#142637')
    // Sloped sides of the oxidized copper roof.
    stone.quad(p(-6.04, 38.3, 6.04), p(6.04, 38.3, 6.04), p(1.7, 44.4, 1.7), p(-1.7, 44.4, 1.7), copper)
  }
  for (const [y, w, h, c] of [
    [18.93, 15.7, 0.36, limestone],
    [26.9, 16.25, 0.72, limestone],
    [27.62, 15.68, 0.43, brass],
    [28.05, 14, 0.83, limestone],
    [28.88, 12, 0.65, brass],
    [29.53, 11.2, 7.89, limestone],
    [37.4, 12.64, 0.44, brass],
    [37.84, 12.3, 0.47, '#2d5354'],
    [44.4, 3.51, 0.33, copper],
    [44.73, 2.23, 1.62, brass],
    [46.35, 2.66, 0.42, copper],
    [46.77, 0.41, 1.84, brass],
  ])
    trim(y, w, h, c)
}
