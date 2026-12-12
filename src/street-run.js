import { angle, dist, bearing, clamp } from './city.js'
import { solidAt } from './region.js'

// Rebuild a small graph from the actual centreline vertices around the player.
// Quantize only the junction key. Keep geometry and directional gates in metres.
function network(s) {
  const nodes = new Map(),
    edges = []
  const get = (x, z) => {
    const key = Math.round(x * 2) + ',' + Math.round(z * 2)
    if (!nodes.has(key)) nodes.set(key, { x, z, links: [] })
    return nodes.get(key)
  }
  for (const tile of s.tiles)
    for (const { width, name, pts } of tile.roads) {
      if (width < 6) continue
      for (let i = 2; i < pts.length; i += 2) {
        const a = get(pts[i - 2], pts[i - 1]),
          b = get(pts[i], pts[i + 1]),
          d = dist(a, b)
        if (d < 0.03) continue
        const edge = { a, b, d, name: name || 'Local road', width }
        a.links.push(edge)
        b.links.push(edge)
        edges.push(edge)
      }
    }
  return edges
}
const other = (q, edge) => (edge.a === q ? edge.b : edge.a)
function safe(s, from, to) {
  const x = Math.min(from.x, to.x),
    u = Math.max(from.x, to.x),
    z = Math.min(from.z, to.z),
    v = Math.max(from.z, to.z)
  const dx = to.x - from.x,
    dz = to.z - from.z
  if (solidAt(s.tiles, to.x, to.z)) return false
  // Check whole segments against every relevant polygon edge, including its courtyard.
  for (const tile of s.tiles)
    for (const b of tile.buildings) {
      if (b.minX > u || b.maxX < x || b.minZ > v || b.maxZ < z) continue
      for (const a of b.polygon)
        for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) {
          const ax = a[j] - from.x,
            az = a[j + 1] - from.z,
            bx = a[i] - a[j],
            bz = a[i + 1] - a[j + 1]
          const cross = dx * bz - dz * bx
          if (Math.abs(cross) < 0.0000001) continue
          const along = (ax * bz - az * bx) / cross,
            edge = (ax * dz - az * dx) / cross
          if (along >= 0 && along <= 1 && edge >= 0 && edge <= 1) return false
        }
    }
  return true
}
export function streetCourse(s) {
  const edges = network(s)
  const choices = [],
    from = s.p
  for (const e of edges) {
    const { a, b, d } = e
    const t = clamp(((from.x - a.x) * (b.x - a.x) + (from.z - a.z) * (b.z - a.z)) / (d * d), 0, 1)
    const r = Math.hypot(from.x - a.x - (b.x - a.x) * t, from.z - a.z - (b.z - a.z) * t)
    if (r < 430)
      choices.push({ edge: e, origin: { x: a.x + t * (b.x - a.x), z: a.z + t * (b.z - a.z) }, range: r })
  }
  choices.sort((a, b) => a.range - b.range)
  for (const { edge, origin } of choices.slice(0, 48)) {
    if (solidAt(s.tiles, origin.x, origin.z)) continue
    const route = trace(s, edge, origin)
    if (route) return route
  }
}
function trace(s, edge, origin) {
  const candidates = []
  for (const first of [edge.a, edge.b]) {
    const points = [],
      seen = new Set([edge])
    let here = origin,
      next = first,
      total = 0,
      heading = bearing(other(first, edge), first),
      street = edge.name
    for (let k = 0; k < 90 && total < 940; k++) {
      if (!safe(s, here, next)) break
      const distance = dist(here, next)
      if (distance > 0.5) {
        const parts = Math.ceil(distance / 36)
        for (let i = 1; i <= parts; i++)
          points.push({
            x: here.x + ((next.x - here.x) * i) / parts,
            z: here.z + ((next.z - here.z) * i) / parts,
            name: street,
          })
        heading = bearing(here, next)
        total += distance
      }
      const options = next.links
        .filter((link) => !seen.has(link))
        .map((link) => {
          const q = other(next, link)
          const turn = Math.abs(angle(bearing(next, q) - heading))
          return {
            link,
            q,
            turn,
            score:
              turn * 0.85 + (link.name === street ? 0 : 0.28) - link.width * 0.04 + dist(q, origin) * 0.0001,
          }
        })
        .sort((a, b) => a.score - b.score)
      const choice = options.find((o) => o.turn < 1.92 && safe(s, next, o.q))
      if (!choice) break
      here = next
      next = choice.q
      street = choice.link.name
      seen.add(choice.link)
    }
    // Tiny GIS vertices are useful for corners, but should not each count as a gate.
    const gates = []
    let last = origin
    total = 0
    for (const q of points)
      if (dist(last, q) > 9) {
        if (!safe(s, last, q)) break
        total += dist(last, q)
        gates.push(q)
        last = q
      }
    if (gates.length >= 3 && total > 85)
      candidates.push({ origin, gates, total, yaw: bearing(origin, gates[0]) })
  }
  return candidates.sort((a, b) => b.total - a.total)[0]
}
export function beginRun(s) {
  const course = streetCourse(s)
  if (!course) return false
  const { origin, yaw, gates, total } = course
  s.courier = null
  s.car = true
  s.parked = []
  s.flying = false
  s.camY = undefined
  s.view = yaw
  Object.assign(s.p, origin, { yaw, alt: 0, speed: 0, y: 0, vy: 0, boost: 100 })
  s.pin = gates[0]
  s.lastSafe = { ...origin, yaw }
  s.run = {
    ...course,
    index: 0,
    seconds: 0,
    par: Math.ceil(16 + total / 11 + gates.length * 0.45),
    county: s.county,
  }
  return true
}
export function checkpoint(s, dt) {
  const { run, p } = s
  if (!run) return
  run.seconds += dt
  const ring = s.pin
  const prev = run.index ? run.gates[run.index - 1] : run.origin,
    next = run.gates[run.index + 1]
  const bend = next && Math.abs(angle(bearing(ring, next) - bearing(prev, ring))) > 0.45
  if (dist(p, ring) > (bend ? 3.85 : 8.25)) return
  run.index++
  if (run.index < run.gates.length) {
    s.pin = run.gates[run.index]
    s.events.push({ type: 'gate', x: p.x, z: p.z })
    return
  }
  const gold = run.seconds <= run.par,
    value = gold ? 620 : 260
  s.save.rep += gold ? 50 : 20
  s.save.coins += value
  if (gold && !s.save.countyWins.includes(run.county)) s.save.countyWins.push(run.county)
  s.events.push({
    type: 'gate',
    text: (gold ? 'County gold' : 'Route clear') + ' · ' + run.seconds.toFixed(1) + 's · +$' + value,
    x: p.x,
    z: p.z,
  })
  s.run = null
  s.pin = null
}
export function resetRun(s) {
  const { run, p } = s
  const at = run.index ? run.gates[run.index - 1] : run.origin
  s.view = bearing(at, s.pin)
  s.camY = undefined
  Object.assign(p, { x: at.x, z: at.z, yaw: s.view, speed: 0, alt: 0, y: 0, vy: 0 })
}
