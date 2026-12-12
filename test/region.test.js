import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import { readMedia } from '../tools/media.js'
import { angle, dist, bearing } from '../src/city.js'
import { fresh, start, tick, loadSave } from '../src/game.js'
import {
  Atlas,
  decodeBundle,
  town,
  streetStop,
  landing,
  solidAt,
  lonlat,
  local,
  mapLinks,
  tileOf,
} from '../src/region.js'
import { setRoute } from '../src/travel.js'
import { beginRun } from '../src/street-run.js'
import { lookouts } from '../src/terrain.js'
import data from '../src/places.js'

async function atlas() {
  const raw = await readMedia('data/metro.bin')
  const parts = JSON.parse(await readFile('data/parts.json', 'utf8'))
  const pieces = new Map()
  let offset = 0,
    count = 0
  assert.deepEqual(Object.keys(parts), data.packs)
  for (const [k, [size, unpacked, sha]] of Object.entries(parts)) {
    const part = raw.subarray(offset, offset + size)
    assert.equal(createHash('sha256').update(part).digest('hex'), sha)
    pieces.set(k, part)
    const bytes = gunzipSync(part)
    assert.equal(bytes.length, unpacked)
    count += decodeBundle(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)).size
    offset += size
  }
  assert.equal(count, 49949)
  assert.equal(offset, raw.length)
  return new Atlas(async (k) => decodeBundle(Uint8Array.from(gunzipSync(pieces.get(k))).buffer))
}
test('Existing saves gain the regional journal and protect their story progress', () => {
  const old = fresh()
  for (const key of ['visits', 'countyWins', 'lookouts', 'deliveries', 'liberated', 'medals']) delete old[key]
  assert.deepEqual(loadSave(JSON.stringify(old)), fresh())
  for (const bad of [{ visits: [614] }, { countyWins: ['nowhere'] }, { lookouts: [0, 0] }])
    assert.equal(loadSave(JSON.stringify({ ...old, ...bad })), null)
  const hero = fresh()
  hero.mission = 8
  hero.step = 1
  const s = start(hero, null, 'trail')
  for (const q of lookouts) {
    s.p.x = q.x
    s.p.z = q.z
    tick(s, 1 / 60)
    tick(s, 1 / 60)
  }
  assert.equal(hero.coins, 125 * 12)
  assert.equal(hero.step, 1)
  assert.equal(hero.mission, 8)
  assert.equal(hero.lookouts.length, 12)
  assert.equal(s.pin, null)
  const flight = start(hero, null, 'trail')
  let glided = false
  for (let i = 0; i < 50; i++) {
    tick(flight, 1 / 60, { z: -1, jump: i === 0, jumpHeld: true })
    if (flight.p.flying) glided = true
  }
  assert.ok(glided)
  assert.ok(flight.p.lift < 100)
})
test(
  'All landmark and Census starts have a street, a clear landing, and a finishable county run',
  { timeout: 180000 },
  async () => {
    const a = await atlas()
    const saved = fresh()
    const sites = [null, ...data.towns.map((_, i) => town(i))]
    assert.equal(sites.length, 615)
    for (const place of sites) {
      const s = start(saved, null, 'metro'),
        where = place || s.destination
      const [lon, lat] = lonlat(where)
      assert.ok(dist(where, local(lat, lon)) < 1e-6)
      assert.equal(new URL(mapLinks(where).map).hostname, 'www.google.com')
      let tiles = await a.around(where)
      const pad = landing(where, tiles) || landing(where, await a.around(where, 3))
      assert.ok(pad, where.name)
      if (place) assert.ok(dist(streetStop(place), pad) < 0.09, place.name)
      s.tiles = await a.around(pad)
      s.county = where.county
      s.lastSafe = pad
      assert.ok(!solidAt(s.tiles, pad.x, pad.z))
      Object.assign(s.p, pad)
      assert.ok(beginRun(s), where.name)
      for (let frame = 0; frame < 4200 && s.run; frame++) {
        const [tx, tz] = tileOf(s.p)
        if (s.tiles[4].x !== tx || s.tiles[4].z !== tz) s.tiles = await a.around(s.p)
        const q = s.pin,
          delta = angle(bearing(s.p, q) - s.p.yaw),
          ahead = s.run.gates[s.run.index + 1]
        const turn = ahead ? Math.abs(angle(bearing(q, ahead) - bearing(s.p, q))) : 0
        const want = Math.abs(delta) > 0.5 ? 5 : turn > 0.5 && dist(q, s.p) < 21 ? 9 : 20
        tick(s, 1 / 30, {
          z: s.p.speed > want ? 0 : -1,
          x: Math.abs(delta) > 0.12 ? Math.sign(delta) : 0,
          guard: Math.abs(delta) > 0.35,
        })
      }
      assert.equal(s.run, null, where.name)
    }
    assert.equal(new Set(saved.countyWins).size, 11)
    assert.equal(saved.mission, 0)
    assert.equal(saved.step, 0)
    assert.ok(loadSave(JSON.stringify(saved)))
    // Fly the actual three-stop loop using stick inputs, loading adjacent cells as the player moves.
    const s = start(saved, null, 'metro')
    s.tiles = await a.around(s.destination)
    Object.assign(s.p, landing(s.destination, s.tiles))
    tick(s, 1 / 60, { lift: true })
    assert.equal(s.flying, true)
    setRoute(s, town(0))
    for (let j = 0; j < 3600 && s.courier; j++) {
      const [x, z] = tileOf(s.p)
      if (x !== s.tiles[4].x || z !== s.tiles[4].z) s.tiles = await a.around(s.p)
      const a0 = bearing(s.p, s.pin) - s.view
      tick(s, 1 / 60, { x: Math.sin(a0), z: -Math.cos(a0) })
    }
    assert.equal(s.courier, null)
    assert.equal(saved.deliveries, 1)
    assert.equal(saved.mission, 0)
    assert.ok(a.index.size <= 12 && a.tiles.size <= 72)
  },
)
