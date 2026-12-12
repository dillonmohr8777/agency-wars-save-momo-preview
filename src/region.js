import places from './places.js'
import { clamp, dist, bearing } from './city.js'

export const SIZE = 512
export const lonlat = ({ x, z }) => [-75.1635 + x / 85300, 39.9526 - z / 111320]
export const local = (lat, lon) => ({ x: (lon + 75.1635) * 85300, z: (39.9526 - lat) * 111320 })
export const town = (index) => {
  const [name, county, x, z, kind] = places.towns[index]
  return { name, county, x, z, kind, index }
}
export function streetStop(place) {
  if (place.index == null) return place
  const [, , , , , x, z] = places.towns[place.index]
  return { ...place, x, z }
}
export function mapLinks(p) {
  const [lng, lat] = lonlat(p),
    q = lat.toFixed(6) + ',' + lng.toFixed(6)
  return {
    map: 'https://www.google.com/maps/search/?api=1&query=' + q,
    street: 'https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=' + q,
  }
}
const packs = new Set(places.packs)
export const cellId = (x, z) => x + ',' + z
export const tileOf = (p) => [Math.floor(p.x / SIZE), Math.floor(p.z / SIZE)]
export function packAt(x, z) {
  const center = x >= -28 && x < 36 && z >= -44 && z < 20
  const g = (n) => (center ? Math.floor((n + 4) / 8) : Math.floor((n + 12) / 24))
  return (center ? 'c' : 'r') + g(x) + '_' + g(z)
}
const decoder = new TextDecoder()
export function decodeBundle(raw) {
  const view = new DataView(raw)
  if (view.getUint32(0) !== 0x41575032) throw Error('Incorrect region file')
  const index = new Map()
  for (let i = 4; i < raw.byteLength;) {
    const x = view.getInt16(i, true),
      z = view.getInt16(i + 2, true),
      length = view.getUint32(i + 4, true)
    i += 8
    if (i + length > raw.byteLength || length < 58) throw Error('Truncated region file')
    index.set(cellId(x, z), new DataView(raw, i, length))
    i += length
  }
  return index
}
export function decodeTile(d, x, z) {
  const ox = x * SIZE,
    oz = z * SIZE
  const tile = { x, z, ox, oz, roads: [], buildings: [], park: [], water: [], elev: [], id: cellId(x, z) }
  if (!d) return tile
  let p = 0
  const num = () => {
    const n = d.getInt16(p, true)
    p += 2
    return n
  }
  const count = () => {
    const n = d.getUint16(p, true)
    p += 2
    return n
  }
  const line = (n) => {
    const a = new Float64Array(n * 2)
    for (let i = 0; i < n; i++) {
      a[i * 2] = num() * 0.1 + ox
      a[i * 2 + 1] = num() * 0.1 + oz
    }
    return a
  }
  const rings = () => Array.from({ length: count() }, () => line(count()))
  for (let i = 0; i < 25; i++) tile.elev.push(num() * 0.25)
  const roads = count(),
    parks = count(),
    water = count(),
    buildings = count()
  for (let i = 0; i < roads; i++) {
    const width = d.getUint8(p++),
      len = d.getUint8(p++),
      size = count()
    const name = decoder.decode(new Uint8Array(d.buffer, d.byteOffset + p, len))
    p += len
    tile.roads.push({ width, name, pts: line(size) })
  }
  for (let i = 0; i < parks + water; i++) (i < parks ? tile.park : tile.water).push(rings())
  for (let i = 0; i < buildings; i++) {
    const measured = num(),
      polygon = rings()
    const a = polygon[0]
    if (!a || a.length < 6) continue
    let minX = Infinity,
      maxX = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity,
      area = 0
    for (let j = 0, k = a.length - 2; j < a.length; k = j, j += 2) {
      minX = Math.min(minX, a[j])
      maxX = Math.max(maxX, a[j])
      minZ = Math.min(minZ, a[j + 1])
      maxZ = Math.max(maxZ, a[j + 1])
      area += a[k] * a[j + 1] - a[k + 1] * a[j]
    }
    const m2 = Math.abs(area) * 0.5
    if (m2 < 0.02) continue
    const salt = (Math.abs(Math.floor(minX * 11 + maxZ * 17)) % 39) / 39
    const height = measured > 0 ? measured / 10 : m2 < 40 ? 3.1 : m2 < 280 ? 5.3 + salt * 3.5 : 7 + salt * 6
    tile.buildings.push({ polygon, height, measured, area: m2, minX, maxX, minZ, maxZ, salt })
  }
  if (p !== d.byteLength) throw Error('Invalid tile boundary')
  return tile
}
const fetchPack = async (key) => {
  const response = await fetch('./assets/region/' + key + '.bin')
  if (!response.ok) throw Error('Map pack ' + key + ' unavailable')
  return decodeBundle(
    await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),
  )
}
export class Atlas {
  constructor(source = fetchPack) {
    this.source = source
    this.index = new Map()
    this.pending = new Map()
    this.tiles = new Map()
  }
  async load(key) {
    if (!packs.has(key)) return null
    if (this.index.has(key)) return this.index.get(key)
    if (this.pending.has(key)) return this.pending.get(key)
    const job = this.source(key)
      .then((data) => {
        this.index.set(key, data)
        if (this.index.size > 12) this.index.delete(this.index.keys().next().value)
        return data
      })
      .finally(() => this.pending.delete(key))
    this.pending.set(key, job)
    return job
  }
  async tile(x, z) {
    const id = cellId(x, z)
    if (this.tiles.has(id)) return this.tiles.get(id)
    const index = await this.load(packAt(x, z))
    const tile = decodeTile(index?.get(id), x, z)
    if (this.tiles.size >= 72) this.tiles.delete(this.tiles.keys().next().value)
    this.tiles.set(id, tile)
    return tile
  }
  async around(p, radius = 1) {
    const [x, z] = tileOf(p),
      jobs = []
    for (let j = -radius; j <= radius; j++)
      for (let i = -radius; i <= radius; i++) jobs.push(this.tile(x + i, z + j))
    return Promise.all(jobs)
  }
}
export function elevation(tile, x, z) {
  if (!tile?.elev.length) return 0
  const a = clamp((x - tile.ox) / 128, 0, 3.999999),
    b = clamp((z - tile.oz) / 128, 0, 3.999999)
  const i = Math.floor(a),
    j = Math.floor(b),
    w = a - i,
    t = b - j,
    q = 5 * j + i,
    e = tile.elev
  return (e[q] * (1 - w) + e[q + 1] * w) * (1 - t) + (e[q + 5] * (1 - w) + e[q + 6] * w) * t
}
export function inside(x, z, a) {
  let yes = false
  for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) {
    if (a[i + 1] > z !== a[j + 1] > z && x < ((a[j] - a[i]) * (z - a[i + 1])) / (a[j + 1] - a[i + 1]) + a[i])
      yes = !yes
  }
  return yes
}
export function contained(x, z, polygon) {
  return inside(x, z, polygon[0]) && !polygon.slice(1).some((a) => inside(x, z, a))
}
export function countyAt(p) {
  for (const [id, [, , rings]] of Object.entries(places.counties))
    if (rings.some((a) => inside(p.x, p.z, a))) return id
}
export function nearestPlace(p) {
  let best = Infinity,
    selected
  for (const [i, [name, county, x, z]] of places.towns.entries()) {
    const d = (p.x - x) ** 2 + (p.z - z) ** 2
    if (d < best) {
      best = d
      selected = i
    }
  }
  return town(selected)
}
export function roadPoint(p, tiles, wide = false) {
  let d = Infinity,
    end = null
  for (const tile of tiles)
    for (const road of tile.roads) {
      if (wide && road.width < 6) continue
      const a = road.pts
      for (let i = 2; i < a.length; i += 2) {
        const dx = a[i] - a[i - 2],
          dz = a[i + 1] - a[i - 1],
          sq = dx * dx + dz * dz
        if (sq < 0.3) continue
        const t = clamp(((p.x - a[i - 2]) * dx + (p.z - a[i - 1]) * dz) / sq, 0, 1)
        const x = a[i - 2] + t * dx,
          z = a[i - 1] + t * dz,
          DD = (x - p.x) ** 2 + (z - p.z) ** 2
        if (DD < d) {
          end = { x, z, yaw: Math.atan2(dx, -dz), name: road.name || 'Local road', width: road.width }
          d = DD
        }
      }
    }
  return end ? { ...end, range: Math.sqrt(d) } : null
}
export function intersects(building, x, z) {
  return (
    x >= building.minX &&
    x <= building.maxX &&
    z >= building.minZ &&
    z <= building.maxZ &&
    contained(x, z, building.polygon)
  )
}
export function solidAt(tiles, x, z) {
  for (const tile of tiles) {
    if (x < tile.ox - 220 || x > tile.ox + 732 || z < tile.oz - 220 || z > tile.oz + 732) continue
    for (const b of tile.buildings) if (intersects(b, x, z)) return b
  }
}
export function landing(request, tiles, requireRoad = true) {
  const q = roadPoint(request, tiles, true) || roadPoint(request, tiles)
  if (q) {
    const spot = { x: q.x, z: q.z }
    if (!solidAt(tiles, q.x, q.z)) return { ...q }
    for (let i = 1; i < 64; i++) {
      for (const dir of [-1, 1]) {
        const x = q.x + Math.sin(q.yaw) * dir * i,
          z = q.z - Math.cos(q.yaw) * dir * i
        if (!solidAt(tiles, x, z)) return { ...q, x, z }
      }
    }
  }
  if (!requireRoad && !solidAt(tiles, request.x, request.z)) return { ...request, yaw: 0, name: 'Overland' }
  return null
}
