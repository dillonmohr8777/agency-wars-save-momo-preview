import { checkpoint, resetRun } from './street-run.js'
import places from './places.js'
import { clamp, dist, bearing, angle } from './city.js'
import { town, streetStop, roadPoint, solidAt, nearestPlace, tileOf, contained, countyAt } from './region.js'
import { lookouts } from './terrain.js'

export const validCounty = (id) => typeof id === 'string' && Object.hasOwn(places.counties, id)
export function survey(s, id = 0) {
  s.metro = true
  s.ridge = false
  s.zone = 0
  s.destination = id === 0 ? { x: 195, z: 46, name: 'Market Street', county: '42101' } : town(id)
  s.job.name = 'Philadelphia'
  s.beat.title = 'Explore the region'
  s.eventsAt = []
  s.parked = []
  s.street = 'Center City'
  s.p.alt = 0
  s.visitClock = 0
  s.cars = []
  s.rivals = []
  s.county = '42101'
  return s
}
function send(s, text) {
  s.events.push({ type: 'gate', text, x: s.p.x, z: s.p.z })
}
export function setRoute(s, from) {
  const nearby = places.towns
    .map((a, i) => streetStop(town(i)))
    .filter((q) => q.index !== from.index && dist(q, from) > 110)
  nearby.sort((a, b) => dist(a, from) - dist(b, from))
  const stops = [nearby[0]]
  for (let i = 1; i < 3; i++) {
    const q = nearby.find((p) => !stops.includes(p) && dist(p, stops.at(-1)) > 140)
    if (q) stops.push(q)
  }
  s.courier = { stops, index: 0, time: 0 }
  s.pin = stops[0]
}
export function discover(s, here) {
  if (!here || here.index == null || s.save.visits.includes(here.index)) return
  s.save.visits.push(here.index)
  s.save.coins += 60
  s.save.rep += 5
  send(s, here.name + ' · +$60')
}
function pointInWater(s, x, z) {
  const tile = s.tiles.find((t) => x >= t.ox && x < t.ox + 512 && z >= t.oz && z < t.oz + 512)
  return tile && tile.water.some((poly) => contained(x, z, poly))
}
export function moveRegion(s, dt, k) {
  const p = s.p
  if (!s.tiles) return
  if (k.reset && s.run) resetRun(s)
  else if (k.reset) {
    Object.assign(p, s.lastSafe, { speed: 0, alt: 0, y: 0, vy: 0 })
    s.flying = false
    s.car = false
    s.view = p.yaw
    s.camY = undefined
    s.parked = []
  }
  if (k.action && s.run) {
    s.run = null
    s.pin = null
    send(s, 'Street run ended')
  }
  if (k.action && !s.flying) {
    const road = roadPoint(p, s.tiles, true)
    if (s.car) {
      s.car = false
      s.parked = [{ x: p.x, z: p.z, yaw: p.yaw }]
      const x = p.x + Math.cos(p.yaw) * 2.1,
        z = p.z + Math.sin(p.yaw) * 2.1
      if (!solidAt(s.tiles, x, z)) {
        p.x = x
        p.z = z
      }
    } else if (road && road.range < 40 && !solidAt(s.tiles, road.x, road.z)) {
      s.car = true
      s.parked = []
      p.x = road.x
      p.z = road.z
      p.yaw = road.yaw + (Math.abs(angle(road.yaw - s.view)) > Math.PI / 2 ? Math.PI : 0)
      s.view = p.yaw
    } else send(s, 'Find a wider street to call the car')
    p.speed = 0
  }
  if (k.lift && !s.car) {
    if (!s.flying) {
      s.flying = true
      p.alt = 2
      s.climb = 72
      p.speed = 0
      send(s, 'Momo lift · Sprint to boost')
    } else if (
      !solidAt(s.tiles, p.x, p.z) &&
      (!pointInWater(s, p.x, p.z) || roadPoint(p, s.tiles)?.range < 6)
    ) {
      s.flying = false
      p.alt = 0
      p.speed = 0
      s.camY = undefined
      const nearest = roadPoint(p, s.tiles, true)
      if (nearest?.range < 9)
        p.yaw = s.view = nearest.yaw + (Math.abs(angle(nearest.yaw - s.view)) > Math.PI / 2 ? Math.PI : 0)
    } else send(s, 'Land on a street or open ground')
  }
  const steer = k.x || 0,
    throttle = -(k.z || 0)
  let a = s.view
  if (s.car) {
    p.steering = steer
    p.braking = !!k.guard || throttle < -0.15
    p.drift = !!k.guard && Math.abs(p.speed) > 8
    p.nitro = k.special && p.boost > 1 && throttle > 0
    p.boost = clamp(p.boost + dt * (p.nitro ? -34 : 6), 0, 100)
    p.speed += clamp(
      throttle * (throttle < 0 ? 9 : p.nitro ? 39 : 22) - p.speed,
      -dt * (k.guard || throttle < 0 ? 34 : 16),
      dt * 16,
    )
    if (k.guard) p.speed *= Math.max(0, 1 - dt * 0.79)
    p.yaw +=
      steer * dt * (k.guard ? 3.05 : 1.9) * clamp(Math.abs(p.speed) / 5, 0.58, 1) * (p.speed < -0.1 ? -1 : 1)
    if (s.run && Math.abs(steer) < 0.1 && p.speed > 0) {
      const correction = angle(bearing(p, s.pin) - p.yaw)
      if (Math.abs(correction) < 1.9) p.yaw += correction * Math.min(1, dt * (s.routeAssist ? 6.5 : 3.5))
    } else if (s.road && Math.abs(steer) < 0.1 && p.speed > 0) {
      const error = angle(s.road.yaw - p.yaw)
      const correction = Math.abs(error) > Math.PI / 2 ? angle(error + Math.PI) : error
      if (Math.abs(correction) < 0.39) p.yaw += correction * Math.min(1, dt * 5)
    }
    s.view += angle(p.yaw - s.view) * dt * 6
    a = p.yaw
  } else {
    s.view += (k.turn || 0) * dt * 2.19
    const input = clamp(Math.hypot(steer, throttle), 0, 1)
    a = s.view + Math.atan2(steer, throttle)
    if (input > 0.05) p.yaw += angle(a - p.yaw) * Math.min(1, dt * 13)
    p.speed = input * (s.flying ? (k.run ? 127 : 47) : k.run ? 8.4 : 4.8)
    p.nitro = false
    if (k.jump && p.y === 0 && !s.flying) p.vy = 6.5
    p.vy -= dt * 17
    p.y = Math.max(0, p.y + p.vy * dt)
    if (!p.y) p.vy = 0
  }
  const u = p.x + Math.sin(a) * p.speed * dt,
    v = p.z - Math.cos(a) * p.speed * dt
  const [tx, tz] = tileOf({ x: u, z: v })
  const cell = s.tiles.find((t) => t.x === tx && t.z === tz)
  if (cell?.elev.length) {
    s.loadingEdge = false
    if (s.flying) {
      p.x = u
      p.z = v
    } else if (p.speed !== 0) {
      const check = (x, z) => solidAt(s.tiles, x, z) || (pointInWater(s, x, z) && (!s.road || s.road.range > 9))
      if (!check(u, v)) {
        p.x = u
        p.z = v
      } else if (!s.car) {
        if (!check(u, p.z)) p.x = u
        else if (!check(p.x, v)) p.z = v
      } else if (s.run && p.timeout <= 0) {
        resetRun(s)
        p.timeout = 0.65
        send(s, 'Back at the last gate')
      } else if (p.timeout <= 0) {
        s.events.push({ type: 'crash', x: p.x, z: p.z })
        p.timeout = 0.5
        p.speed *= -0.28
      }
    }
  } else {
    p.speed = 0
    s.loadingEdge = true
  }
  if (s.flying) {
    s.climb = clamp((s.climb || 75) + dt * ((k.run ? 56 : 0) - (k.guard ? 76 : 0)), 18, 385)
    const b = solidAt(s.tiles, p.x, p.z)
    p.alt = Math.max((b?.height || 0) + 4, p.alt + (s.climb - p.alt) * Math.min(1, dt * 3.4))
  }
  if (s.run) checkpoint(s, dt)
  if (s.courier) s.courier.time += dt
  s.visitClock -= dt
  if (s.visitClock <= 0) {
    s.visitClock = 0.22
    const here = nearestPlace(p)
    s.county = countyAt(p) || here.county
    s.regionLabel = here.name
    s.road = roadPoint(p, s.tiles)
    s.street = s.road?.range < 22 ? s.road.name : s.flying ? 'Above ' + here.name : here.name
    if (s.road && s.road.range < 3 && !s.flying && !solidAt(s.tiles, p.x, p.z))
      s.lastSafe = { x: p.x, z: p.z, yaw: p.yaw }
    if (dist(p, here) < 120) discover(s, here)
    if (s.savedAt != null) {
      discover(s, town(s.savedAt))
      s.savedAt = null
    }
    if (!s.run && s.pin && dist(p, s.pin) < (s.pin.index == null ? 15 : 65)) {
      discover(s, s.pin)
      if (s.courier) {
        s.courier.index++
        if (s.courier.index === s.courier.stops.length) {
          const value = Math.max(300, 800 - Math.floor(s.courier.time))
          s.save.coins += value
          s.save.rep += 40
          s.save.deliveries++
          send(s, 'Circuit complete · +$' + value)
          s.courier = null
          s.pin = null
        } else {
          s.pin = s.courier.stops[s.courier.index]
          send(s, 'Next stop · ' + s.pin.name)
        }
      } else {
        send(s, 'Arrived')
        s.pin = null
      }
    }
  }
}
export function lookoutTick(s) {
  const p = s.p
  for (const q of lookouts)
    if (dist(p, q) < 3.15 && !s.save.lookouts.includes(q.id)) {
      s.save.lookouts.push(q.id)
      s.save.coins += 125
      s.save.rep += 20
      send(s, q.name + ' · +$125')
    }
  const pending = lookouts.filter((q) => !s.save.lookouts.includes(q.id))
  if (!s.pin || !pending.includes(s.pin)) s.pin = pending.sort((a, b) => dist(a, p) - dist(b, p))[0] || null
}
