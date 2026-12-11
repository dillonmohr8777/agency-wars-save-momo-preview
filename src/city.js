export const S = 82,
  SIZE = 16,
  EDGE = S * SIZE,
  LANE = 11.5
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const bearing = (a, b) => Math.atan2(b.x - a.x, a.z - b.z)
export const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a))
export function random(seed) {
  let k = seed >>> 0
  return () => (k = (Math.imul(1664525, k) + 1013904223) >>> 0) / 4294967296
}
export const choose = (r, a) => a[Math.floor(r() * a.length)]
export const intersection = (x, z) => ({ x: x * S, z: z * S })
export const block = (x, z) => (z < 7 ? (x < 8 ? 0 : 1) : x < 8 ? 2 : z < 12 ? 3 : 4)
export const nearby = (v) => Math.round(v / S) * S
export const districtOf = (p) => block(Math.round(p.x / S), Math.round(p.z / S))
export const gridPos = (p) => ({ x: nearby(p.x), z: nearby(p.z) })
export function streetMove(p, x, z, r = 0.48) {
  const h = LANE - r
  const stop = (v, cross) => (Math.abs(cross - nearby(cross)) > h ? clamp(v, nearby(v) - h, nearby(v) + h) : v)
  const a = clamp(stop(x, p.z), -h, EDGE + h),
    b = clamp(stop(z, a), -h, EDGE + h)
  p.x = a
  p.z = b
  return Math.abs(x - a) + Math.abs(z - b) > 0.001
}
// All routes turn at actual intersections. Long legs pass through the district rather than doubling back.
export function course(seed, origin, n, span, region) {
  const r = random(seed),
    route = [origin]
  let axis = r() > 0.5 ? 'x' : 'z'
  for (let i = 0; i < n; i++) {
    const prev = route.at(-1),
      v = prev[axis] / S
    const min = region[axis === 'x' ? 1 : 2] - 1,
      max = region[axis === 'x' ? 3 : 4] + 1
    let opts = []
    for (let j = -span; j <= span; j++) {
      if (!j || v + j < min || v + j > max) continue
      const p = { ...prev, [axis]: (v + j) * S }
      let score = r() * 4 + Math.abs(j) * 0.7 - (route.slice(-8).some((q) => dist(p, q) < 1) ? 6 : 0)
      opts.push({ p, score })
    }
    route.push(opts.sort((a, b) => b.score - a.score)[0].p)
    axis = axis === 'x' ? 'z' : 'x'
  }
  return route
}
// A moving stream per road, stable even as the camera crosses districts.
export function traffic(p, t) {
  const cars = [],
    period = EDGE + S * 2
  for (let i = 0; i < 2; i++) {
    const along = i ? 'z' : 'x',
      cross = i ? 'x' : 'z'
    for (
      let row = Math.max(0, Math.round(p[cross] / S) - 1);
      row <= Math.min(SIZE, Math.round(p[cross] / S) + 1);
      row++
    ) {
      for (let j = 0; j < 10; j++) {
        const dir = j % 2 ? 1 : -1
        const u =
          ((((row * 53 + i * 79 + (j * period) / 10 + t * dir * (6 + (row % 3)) + period) % period) + period) %
            period) -
          S
        if (Math.abs(p[along] - u) < 125)
          cars.push({
            [along]: u,
            [cross]: row * S + dir * (i ? -3.5 : 3.5),
            yaw: i ? (dir > 0 ? Math.PI : 0) : (dir * Math.PI) / 2,
            id: i * 1000 + row * 10 + j,
          })
      }
    }
  }
  return cars
}
export const CELL = 5,
  GRID = 17
export const gridPt = (x, z) => ({ x: x * CELL, z: z * CELL })
export function maze(seed, n) {
  const r = random(seed),
    walls = Array.from({ length: GRID }, () => Array(GRID).fill(1))
  const dirs = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ]
  const inside = (x, z) => x > 0 && z > 0 && x < GRID - 1 && z < GRID - 1
  const floor = []
  function visit(x, z) {
    walls[z][x] = 0
    floor.push(gridPt(x, z))
    let left = dirs.slice()
    while (left.length) {
      const [a, b] = left.splice(Math.floor(r() * left.length), 1)[0]
      if (inside(x + 2 * a, z + 2 * b) && walls[z + 2 * b][x + 2 * a]) {
        walls[z + b][x + a] = 0
        visit(x + 2 * a, z + 2 * b)
      }
    }
  }
  visit(1, 1)
  for (let i = 0; i < 35; i++) {
    const x = 1 + Math.floor(r() * (GRID - 2)),
      z = 1 + Math.floor(r() * (GRID - 2))
    if (x % 2 !== z % 2) walls[z][x] = 0
  }
  const pads = [floor[0]]
  for (let i = 0; i < n; i++) {
    let points = floor.filter((q) => !pads.includes(q) && dist(q, pads.at(-1)) > 32)
    if (!points.length) points = floor.filter((q) => !pads.includes(q))
    pads.push(choose(r, points))
  }
  const drones = []
  for (let i = 0; i < 18; i++) {
    const p = choose(r, floor.slice(3)),
      axis = r() > 0.5 ? 'x' : 'z',
      a = { ...p },
      b = { ...p }
    a[axis] -= CELL
    b[axis] += CELL
    while (!walls[a.z / CELL][a.x / CELL]) a[axis] -= CELL
    while (!walls[b.z / CELL][b.x / CELL]) b[axis] += CELL
    a[axis] += CELL
    b[axis] -= CELL
    if (b[axis] - a[axis] >= 10) drones.push({ ...p, a, b, disabled: 0 })
  }
  return { walls, pads, drones }
}
export function mazeMove(walls, p, x, z) {
  const clear = (u, v) =>
    !walls[Math.round(v / CELL)]?.[Math.round(u / CELL)] &&
    u > 0 &&
    v > 0 &&
    u < CELL * (GRID - 1) &&
    v < CELL * (GRID - 1)
  const ok = (a, b) =>
    clear(a - 0.46, b - 0.46) &&
    clear(a + 0.46, b - 0.46) &&
    clear(a + 0.46, b + 0.46) &&
    clear(a - 0.46, b + 0.46)
  if (ok(x, p.z)) p.x = x
  if (ok(p.x, z)) p.z = z
}
export const spin = (v) => ((v << 1) & 15) | (v >> 3)
export function power(board, n) {
  const live = new Set([0]),
    queue = [0]
  while (queue.length) {
    const index = queue.shift()
    for (const [i, d] of [-n, 1, n, -1].entries()) {
      const next = index + d
      if ((i === 1 && next % n === 0) || (i === 3 && index % n === 0)) continue
      if (board[index] & (1 << i) && board[next] & (1 << ((i + 2) % 4)) && !live.has(next)) {
        live.add(next)
        queue.push(next)
      }
    }
  }
  return live
}
// A random spanning tree always has a complete wiring solution.
export function circuit(seed, n) {
  const r = random(seed),
    board = Array(n * n).fill(0),
    seen = new Set()
  function crawl(index) {
    seen.add(index)
    const opts = [0, 1, 2, 3]
    while (opts.length) {
      const i = opts.splice(Math.floor(r() * opts.length), 1)[0],
        next = index + [-n, 1, n, -1][i]
      if (
        (i === 1 && next % n === 0) ||
        (i === 3 && index % n === 0) ||
        next < 0 ||
        next >= n * n ||
        seen.has(next)
      )
        continue
      board[index] |= 1 << i
      board[next] |= 1 << ((i + 2) % 4)
      crawl(next)
    }
  }
  crawl(0)
  const goal = board.slice()
  for (let i = 0; i < n * n; i++) for (let k = Math.floor(r() * 4); k > 0; k--) board[i] = spin(board[i])
  if (power(board, n).size === n * n) board[0] = spin(board[0])
  return { board, n, goal, cursor: 0 }
}
