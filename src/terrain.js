import { clamp, dist, random } from './city.js'

export const lookouts = [
  [1, -13, 'The listening tree'],
  [-31, -37, 'Red Kite Pass'],
  [-52, -71, 'Copper Falls'],
  [-17, -84, 'Boathouse Rocks'],
  [31, -72, 'Liberty Arch'],
  [69, -41, 'Foxglove Hollow'],
  [72, -5, 'The high meadow'],
  [48, 31, 'Walnut Bluff'],
  [7, 58, 'The old aqueduct'],
  [-47, 46, 'Hollow Hill'],
  [-79, 9, 'Sunset Pines'],
  [-11, 8, 'Signal House'],
].map(([x, z, name], id) => ({ x, z, name, id }))

export function altitude(x, z) {
  const rim = 1 / (1 + Math.exp((z + 38 + 6 * Math.sin(x * 0.065)) / 8.8))
  return (
    2.1 * Math.sin(x * 0.068 + 0.36) * Math.sin(z * 0.046) +
    1.34 * Math.cos(z * 0.085 + x * 0.025) +
    0.45 * Math.sin(x * 0.238 + 1.9) * Math.sin(z * 0.168) +
    0.145 * Math.cos(x * 0.41) * Math.sin(z * 0.33) -
    15 * rim +
    Math.max(0, z) * 0.081 +
    Math.max(0, Math.abs(x) - 21) * 0.052 +
    4.7 * Math.exp(-((x + 36) ** 2 + (z + 13) ** 2) * 0.0021) +
    3.2 * Math.exp(-((x - 46) ** 2 + (z + 31) ** 2) * 0.0026)
  )
}
export const pathCenter = (z) =>
  0.7 * Math.sin(z * 0.34) + 9 * Math.sin((z + 8) * 0.055) * Math.min(1, Math.abs(z) / 31)
export function trailRoute(n, seed) {
  const r = random(seed)
  const path = [{ x: 0, z: 0 }]
  const spots = [...lookouts]
  while (path.length <= n) {
    const from = path.at(-1)
    const next = spots
      .map((point, i) => ({ i, score: Math.abs(dist(point, from) - 81) + r() * 14 }))
      .sort((a, b) => a.score - b.score)[0]
    path.push(spots.splice(next.i, 1)[0])
  }
  return path
}
export function fly(s, dt, held, x, z) {
  const { p } = s
  const old = altitude(p.x, p.z)
  const u = clamp(x, -98, 98),
    v = clamp(z, -91, 79)
  const ground = altitude(u, v)
  if (p.y > 0.005) p.y += old - ground
  p.x = u
  p.z = v
  const glide = held && p.y > 0.04 && p.vy <= 0.1 && p.lift > 0
  p.flying = glide
  if (glide) {
    p.vy = Math.max(-1.12, p.vy)
    p.lift = Math.max(0, p.lift - 9 * dt)
    p.x = clamp(p.x + Math.sin(p.yaw) * dt * 3, -98, 98)
    p.z = clamp(p.z - Math.cos(p.yaw) * dt * 3, -91, 79)
    p.y += ground - altitude(p.x, p.z)
  }
  if (p.y <= 0.005) {
    p.y = 0
    p.vy = 0
    p.flying = false
    p.lift = Math.min(100, p.lift + 22 * dt)
  }
}
export function explore(save) {
  return { id: 0, name: 'Skyline Trail', district: 0, act: 0, steps: [], sky: true }
}
