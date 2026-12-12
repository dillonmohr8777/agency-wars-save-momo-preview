import { CELL, GRID, EDGE, S, clamp, dist, gridPos } from './city.js'

// Route through open vent cells only. A pulse reveals the path, including the blind turns.
export function ventTrail(s) {
  if (!s.walls || !s.target) return []
  const code = (p) => Math.round(p.z / CELL) * GRID + Math.round(p.x / CELL)
  const src = code(s.p),
    dst = code(s.target),
    id = src + '-' + dst
  if (s.trail?.id === id) return s.trail.points
  const prev = new Map([[src, null]]),
    pending = [src]
  for (const p of pending) {
    if (p === dst) break
    for (const q of [p + GRID, p - GRID, p + 1, p - 1]) {
      if (prev.has(q) || s.walls[Math.floor(q / GRID)]?.[q % GRID] !== 0) continue
      pending.push(q)
      prev.set(q, p)
    }
  }
  const points = []
  if (prev.has(dst))
    for (let i = dst; i !== null; i = prev.get(i))
      points.push({ x: (i % GRID) * CELL, z: Math.floor(i / GRID) * CELL })
  points.reverse()
  s.trail = { id, points }
  return points
}

export function cityPin(s, u, v) {
  if (!s.roam) return
  const road = (n) => clamp((n - 0.5) * (EDGE + 100) + EDGE / 2, 0, EDGE)
  const raw = { x: road(u), z: road(v) }
  const nearby = s.eventsAt.find((e) => dist(e, raw) < 25)
  s.pin = nearby || gridPos(raw)
}
export function ridePath(s) {
  if (!s.pin) return []
  const { p, pin } = s
  const next = gridPos(p)
  const onZ = Math.abs(p.x - next.x) < Math.abs(p.z - next.z)
  const turn = onZ ? { x: next.x, z: pin.z } : { x: pin.x, z: next.z }
  const path = [p]
  if (dist(p, turn) > 6 && dist(turn, pin) > 1) path.push(turn)
  path.push(pin)
  return path
}
export function challenge(s) {
  if (s.roam) return null
  const key = s.k
  const feats = {
    C: [true, 'Meet the crew'],
    B: [s.damage < 30, 'Take less than 30 damage'],
    K: [s.damage < 45, 'Hold the block under 45 damage'],
    H: [s.node >= 80, 'Leave 80% signal'],
    Y: [s.damage < 60, 'Take less than 60 damage'],
    R: [s.clock > 20, 'Finish with 20 seconds left'],
    D: [s.slides >= Math.ceil(s.n * 0.45), 'Drift at ' + Math.ceil(s.n * 0.45) + ' gates'],
    G: [!s.crashes, 'No hard impacts'],
    L: [s.cargo >= 85, 'Deliver 85% cargo'],
    T: [!s.crashes, 'Avoid collisions'],
    E: [s.p.health >= 65, 'Keep at least 65 health'],
    M: [s.damage < 30, 'Take less than 30 damage'],
    U: [s.damage < 30, 'Take less than 30 damage'],
    J: [s.misses <= s.n * 3, 'Miss at most ' + s.n * 3 + ' beats'],
    P: [!s.hints, 'Solve without help'],
    F: [s.clears >= s.n, 'Jump ' + s.n + ' hurdles'],
  }
  return feats[key]
}
export const badges = ['Good neighbor', 'First responder', 'Street captain', 'Local legend']
export function rank(rep) {
  return rep >= 2400 ? 3 : rep >= 900 ? 2 : rep >= 200 ? 1 : 0
}
export const stageKey = (s) => s.job.id + '.' + s.step
export function routeHint(s) {
  if (!s.route || s.idx >= s.n) return ''
  if (s.k === 'R') {
    const q = s.rival
    const lead = q.leg === s.idx ? dist(q, s.target) - dist(s.p, s.target) : (s.idx - q.leg) * S
    return lead > 1 ? 'Leading' : lead < -1 ? 'Chasing' : 'Level'
  }
  if (s.k === 'D') return s.slides + ' slides'
  if (s.k === 'T' && s.late > 0) return 'Losing them · ' + Math.ceil(8 - s.late) + 's'
  if (s.k === 'F') return s.clears + ' jumps'
  return ''
}
