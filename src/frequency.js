import { validRunners, runnersTick, runnerObjective, nearRunner } from './runners.js'
import { mailObjective, validMail } from './windways.js'
// The Last Frequency. Simulation state is per-slot. District visitors, pins and
// animation are derived from it on entry and never stored as executable/UI data.
import { S, EDGE, nearby, clamp, dist, districtOf } from './city.js'
import { districts, founders } from './story.js'
import { newMarket, validMarket, marketTick, marketMood, marketTarget, marketNames } from './market.js'
import { startRelay, validRelay, solvedRelay, turnRelay } from './tuning.js'

export const bands = ['Common Thread', 'Radio Underground', 'Crownline']
export const finishes = ['commons', 'underground', 'syndicate']
export const neighborhoods = districts.map((d) => d[0])
export const names = ['Iris Bell', 'Kit', 'Sol Vega', 'Wynn Park', 'Rue Mercer']
export const chapters = [
  'The blank edition',
  'Someone on the line',
  'The detour',
  'A name in lights',
  'Who owns the air?',
]
export const goods = ['copper', 'glass', 'cloth']
export const hubs = [
  [4, 5],
  [9, 5],
  [5, 8],
  [9, 9],
  [10, 13],
].map(([i, j], d) => ({
  x: i * S,
  z: j * S,
  d,
  shop: { x: i * S + 9, z: j * S - 15, d, kind: 'shop', name: names[d], color: '#83ffda' },
  relay: {
    x: i * S + 10,
    z: j * S - 36,
    d,
    kind: 'relay',
    name: neighborhoods[d] + ' relay',
    color: '#ffc95b',
  },
  tape: {
    x: i * S - 8.8,
    z: j * S - (d % 2 ? 63 : 46),
    d,
    kind: 'tape',
    name: 'Lost tape',
    color: '#a9cdfe',
  },
}))
export const pickups = hubs.flatMap(({ x, z, d }) =>
  Array.from({ length: 9 }, (_, i) => ({
    x: x + (i < 4 ? 8.5 : i < 7 ? -8.5 : i === 7 ? -37 : 37),
    z: z + (i < 4 ? [-8, -24, -29, -56][i] : i < 7 ? [-16, -36, -58][i - 4] : 8.5),
    item: (i + 2 * d) % 3,
    d,
    id: d * 9 + i,
  })),
)
const five = (cb) => hubs.map((_, i) => cb(i))
const coords = (a) =>
  a &&
  [a.x, a.z].every((n) => Number.isFinite(n) && n >= -12 && n <= EDGE + 12) &&
  (Math.abs(a.x - nearby(a.x)) < 11.6 || Math.abs(a.z - nearby(a.z)) < 11.6)
const int = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi
const check = (a, len, fn) => Array.isArray(a) && a.length === len && Array.from(a).every(fn)
const bool = (v) => typeof v === 'boolean'
export function validFrequency(f) {
  if (
    !f ||
    f.v !== 1 ||
    !validMail(f.mail) ||
    !validRunners(f.runners) ||
    !validMarket(f.market) ||
    !check(f.power, 5, bool) ||
    !check(f.met, 5, bool) ||
    !check(f.tapes, 5, bool) ||
    !check(f.found, 5, bool) ||
    !check(f.dials, 5, (r, i) => validRelay(r) && solvedRelay(i, r) === f.power[i]) ||
    !check(f.choices, 5, (n) => int(n, -1, 2)) ||
    !check(f.salvage, pickups.length, (n) => Number.isFinite(n) && n >= 0 && n <= f.market.clock + 180) ||
    !int(f.act, 0, 5) ||
    !check(f.claims, 2, bool) ||
    !f.choices.every((choice, i) => (i < f.act ? choice >= 0 && f.met[i] && f.power[i] : choice === -1)) ||
    f.ending !== (f.act === 5 ? finishes[f.choices[4]] : '') ||
    !coords(f.pos) ||
    !Number.isFinite(f.pos.view) ||
    Math.abs(f.pos.view) > Math.PI + 0.01 ||
    !bool(f.pos.momo) ||
    !int(f.xp, 0, 100000000) ||
    !check(f.skills, 3, (n) => int(n, 0, 3)) ||
    f.skills.reduce((a, b) => a + b, 0) > Math.floor(f.xp / 100)
  )
    return false
  return true
}
export function grant(s, n) {
  const f = s.save.frequency
  const before = Math.floor(f.xp / 100)
  f.xp = Math.min(100000000, f.xp + n)
  if (Math.floor(f.xp / 100) > before) signal(s, 'gate', 'Skill point earned · Open the city log')
}
export function standing(f, i, delta) {
  f.market.rep[i] = clamp(f.market.rep[i] + delta, -100, 100)
}
export function skillPoints(f) {
  return Math.min(9, Math.floor(f.xp / 100)) - f.skills.reduce((n, i) => n + i, 0)
}
export function signal(s, type, text, point = s.p) {
  s.events.push({ type, text, x: point.x, z: point.z })
}
export function position(s) {
  if (!s.frequency || s.roamMode === 'fight' || s.result) return
  const pos = s.save.frequency.pos
  pos.x = s.p.x
  pos.z = s.p.z
  pos.view = Math.atan2(Math.sin(s.view), Math.cos(s.view))
  pos.momo = s.hero === 3 && !s.car
}
export function startFrequency(s) {
  if (!s.save.frequency) {
    s.save.frequency = {
      v: 1,
      market: newMarket(),
      power: five(() => false),
      met: five(() => false),
      dials: five(startRelay),
      act: 0,
      choices: five(() => -1),
      ending: '',
      found: five((i) => !i),
      tapes: five(() => false),
      claims: [false, false],
      salvage: pickups.map(() => 0),
      xp: 0,
      skills: [0, 0, 0],
      pos: { x: 336, z: 410, view: 0, momo: false },
    }
    s.save.coins += 60
  }
  const f = s.save.frequency
  s.frequency = true
  s.job.name = 'The Last Frequency'
  s.day = f.market.clock
  const hour = (Math.floor(s.day / 60) + 9) % 24
  s.night = hour < 6 || hour >= 18
  s.hero = f.pos.momo ? 3 : s.save.hero
  s.view = f.pos.view
  Object.assign(s.p, { x: f.pos.x, z: f.pos.z, yaw: f.pos.view })
  s.parked = [{ x: nearby(f.pos.x) + 2, z: nearby(f.pos.z) - 3, yaw: 0 }]
  s.residents = hubs.map((h) => ({ ...h.shop, yaw: 0, walking: false, panic: false }))
  s.field = { points: [], interact: '', place: '', task: '', count: '' }
  s.roamTimer = 1.5
  s.nextField = 0
  s.nextReach = 0
  s.track = 'story'
  if (f.market.freight) s.track = 'cargo'
  fieldTick(s, 0)
  return s
}
export const tapeLines = [
  'A press thumps twice, then stops. Iris whispers, “When it prints a blank page, hold it to the light.”',
  'A pair of voices argue over the last song. One belongs to Kit. The other is a recording of Kit, ten years younger.',
  'Bicycle bells, each tuned a note apart. Sol recorded the old mail route before it became a private road.',
  'Wynn reads fifty names into a microphone. It takes three attempts to say the last one. It’s their own.',
  'The dock clock rings thirteen times. Under the last bell you hear Momo asking, “Are we still on?”',
]
export function awaken(s, i) {
  const f = s.save.frequency
  if (f.power[i] || !solvedRelay(i, f.dials[i])) return false
  f.power[i] = true
  f.found[i] = true
  s.save.coins += 55
  grant(s, 70)
  standing(f, 1, 4)
  signal(s, 'relay', '', hubs[i].relay)
  return true
}
export function tune(s, d, i) {
  const f = s.save.frequency
  if (f.power[d]) return false
  turnRelay(d, f.dials[d], i)
  signal(s, 'tune', '', hubs[d].relay)
  return awaken(s, d)
}
// The signal may be recovered above ground or in the tunnels. Progress from
// free exploration counts too, so the order in which players roam matters.
export function proof(save, d = save.frequency.act) {
  const f = save.frequency
  const tunnel = f.below?.cleared.some(Boolean)
  if (d === 1) return !!(f.tapes.some(Boolean) || f.mail?.some(Boolean) || save.lookouts.length || tunnel)
  if (d === 2)
    return !!(
      save.liberated.length ||
      f.runners?.some(Boolean) ||
      f.market.runs ||
      Object.values(f.market.mods).some(Boolean) ||
      f.market.owned.some(Boolean)
    )
  if (d === 3)
    return !!(
      save.visits.length ||
      save.liberated.length >= 2 ||
      tunnel ||
      f.tapes.filter(Boolean).length >= 3
    )
  return true
}
export function canSign(save, d) {
  const f = save.frequency
  return f.act === d && f.met[d] && f.power[d] && proof(save, d)
}
export function hasBackers(f, i) {
  return f.choices.slice(0, 4).includes(i) || f.market.rep[i] >= 10 || f.tapes.every(Boolean)
}
export function chooseSide(s, d, i) {
  const f = s.save.frequency
  if (!int(i, 0, 2) || !canSign(s.save, d) || (d === 4 && !hasBackers(f, i))) return false
  f.choices[d] = i
  const rival = (i + 2) % 3
  standing(f, i, 16)
  standing(f, rival, -7)
  if (i === 0) f.market.stock = f.market.stock.map((v) => Math.min(999999, v + 2))
  if (i === 1) {
    s.p.boost = 100
    s.p.hype = 100
    f.market.stock[0] = Math.min(999999, f.market.stock[0] + 3)
  }
  s.save.coins += i === 2 ? 165 : 75
  f.act++
  if (d === 4) f.ending = finishes[i]
  s.track = 'story'
  grant(s, 100)
  signal(s, 'chapter', '', hubs[d].shop)
  return true
}
export function storyTarget(s) {
  const f = s.save.frequency,
    d = f.act
  if (d === 5) return null
  if (f.met[d] && !f.power[d]) return hubs[d].relay
  if (d === 1 && f.power[d] && f.met[d] && !proof(s.save)) return hubs[d].tape
  return s.residents[d]
}
function findTarget(s) {
  const f = s.save.frequency
  if (s.track === 'cargo') {
    const d = marketTarget(s.save)
    if (d != null) return s.residents[d]
    s.track = 'story'
  }
  if (s.track === 'tape')
    return hubs.filter((h) => !f.tapes[h.d]).sort((a, b) => dist(a.tape, s.p) - dist(b.tape, s.p))[0]?.tape
  if (s.track === 'custom') return s.customPin
  return storyTarget(s)
}
function residents(s, dt) {
  const { p } = s
  for (const a of s.residents) {
    const d = a.d,
      h = hubs[d].shop
    if (dist(h, p) > 85) continue
    const range = dist(a, p)
    const alarm = s.roamMode === 'fight' || (s.car && range < 11 && Math.abs(p.speed) > 5)
    const mood = marketMood(s.save, d)
    a.panic = alarm
    const stay = range < 6 && !s.car && !alarm
    const phase = s.day / 17 + d * 1.92
    const dest = alarm
      ? h.z - 5
      : !mood.open
        ? h.z - 1
        : Math.sin(phase) > 0.41
          ? h.z + (mood.rush ? -3.3 : 2.25)
          : h.z
    const step = clamp(dest - a.z, -dt * (alarm ? 3.7 : 1.13), dt * (alarm ? 3.7 : 1.13))
    a.walking = !stay && Math.abs(step) > 0.0001
    if (a.walking) a.z += step
    const yaw = stay ? Math.atan2(p.x - a.x, p.z - a.z) : a.walking ? (step < 0 ? Math.PI : 0) : -0.84
    a.turn = Math.atan2(Math.sin(yaw - a.yaw), Math.cos(yaw - a.yaw))
    a.yaw += a.turn * Math.min(1, dt * 5.5)
  }
}
function salvage(s) {
  const f = s.save.frequency,
    m = f.market
  const span = 1.65 + 1.15 * m.mods.magnet + (s.hero === 3 ? 0.55 : 0) + (s.p.flash > 0 ? 5 : 0)
  for (const q of pickups) {
    if (f.salvage[q.id] > m.clock || dist(q, s.p) > span || s.p.y > 3) continue
    f.salvage[q.id] = m.clock + 150
    const amount =
      1 + Number(f.ending === 'underground' && s.night) + Number(f.skills[1] > 0 && q.id % 4 < f.skills[1])
    m.stock[q.item] = Math.min(999999, m.stock[q.item] + amount)
    grant(s, 5)
    signal(s, 'pickup', '+' + amount + ' ' + goods[q.item], q)
  }
}
export function fieldTick(s, dt, carAvailable = false) {
  const f = s.save.frequency,
    m = f.market
  const notice = marketTick(s.save, dt)
  runnersTick(s, dt)
  if (notice) signal(s, 'gate', notice)
  residents(s, dt)
  if (s.t < s.nextField && dt > 0) {
    position(s)
    return
  }
  s.nextField = s.t + 0.1
  if (!s.car && s.roamMode !== 'fight') salvage(s)
  const field = s.field
  const now = districtOf(s.p)
  const target = findTarget(s)
  s.field.target = target
  const active = s.roamMode === 'fight'
  const range = target ? Math.round(dist(s.p, target)) : 0
  s.pin = !active && range > 4 ? target : null
  const candidates = []
  field.points = []
  for (const a of s.residents) {
    const { relay, tape } = hubs[a.d]
    const nearby = dist(a, s.p) < 36
    if (nearby && !f.found[a.d]) {
      f.found[a.d] = true
      grant(s, 20)
      signal(s, 'gate', neighborhoods[a.d] + ' station found')
    }
    candidates.push(a, relay)
    field.points.push(a)
    if (!f.power[a.d]) field.points.push({ ...relay, name: '' })
    if (!f.tapes[a.d]) {
      candidates.push(tape)
      if (s.scan > 0 || dist(tape, s.p) < 11 || target === tape) field.points.push(tape)
    }
  }
  if (!s.mail) for (const courier of s.runners) if (dist(courier, s.p) < 140) field.points.push(courier)
  const q =
    !s.car && !active && s.p.y < 1.9
      ? (!s.errand && candidates.find((a) => dist(s.p, a) < 3.8)) || nearRunner(s)
      : null
  field.near = q
  field.interact = q
    ? q.kind === 'runner'
      ? 'Talk to ' + q.name
      : q.kind === 'shop'
        ? 'Talk to ' + names[q.d]
        : q.kind === 'relay'
          ? f.power[q.d]
            ? 'Use station'
            : 'Tune relay'
          : 'Play tape'
    : carAvailable && !active && !s.errand
      ? 'Drive'
      : ''
  const track =
    s.track === 'cargo'
      ? 'Deliver to ' + marketNames[target?.d]
      : s.track === 'custom'
        ? 'Waypoint'
        : target?.kind === 'relay'
          ? 'Tune the ' + neighborhoods[target.d] + ' relay'
          : target?.kind === 'tape'
            ? 'Recover the lost tape'
            : target
              ? 'Meet ' + target.name
              : 'Explore the city'
  field.task = active ? 'Hold the block' : track
  const hour = (Math.floor(m.clock / 60) + 9) % 24
  const minutes = String(Math.floor(m.clock % 60)).padStart(2, '0')
  field.count = active
    ? s.foes.filter((v) => v.hp > 0).length + ' rivals'
    : hour + ':' + minutes + '  ·  ' + f.power.filter(Boolean).length + '/5 on air'
  field.place = neighborhoods[now] + '  /  ' + (f.act < 5 ? 'Ch. ' + (f.act + 1) : 'After hours')
  if (s.errand) {
    const objective = runnerObjective(s)
    s.pin = objective.target
    Object.assign(field, objective, { place: s.runners[s.errand.d].name + '  /  Courier' })
  }
  if (s.mail) {
    const guide = mailObjective(s)
    s.pin = guide.target
    Object.assign(field, guide, { place: s.mail.title, near: null, interact: '' })
  }
  s.beat.title = field.task
  if (s.track === 'custom' && range <= 6) {
    s.track = 'story'
    signal(s, 'gate', 'Arrived')
  }
  if (s.track === 'tape' && !target) s.track = 'story'
  position(s)
}
export function fieldCommand(s, k, carAvailable) {
  if (s.roamMode === 'fight' || s.car || s.mail) return false
  if (k.lift && !s.errand) {
    s.hero = s.hero === 3 ? s.save.hero : 3
    s.p.attack = 0
    s.p.dodge = 0
    signal(s, 'momo', s.hero === 3 ? 'Momo · Hold jump to fly, pulse to scan' : founders[s.hero])
  }
  if (s.hero === 3 && (k.hit || k.special) && s.p.pulse <= 0) {
    s.p.pulse = 2.7 - 0.33 * s.save.frequency.skills[2]
    s.p.flash = 0.45
    s.scan = 6
    s.nextField = 0
    signal(s, 'zap', 'Signal scan')
  }
  if (!k.action) return false
  fieldTick(s, 0, carAvailable)
  const q = s.field.near
  if (!q) return false
  s.encounter = q
  return true
}
export function arrive(s, d) {
  const h = hubs[d]
  s.car = false
  s.roamTimer = 2
  s.rivals = []
  s.heat = 0
  s.view = 0
  Object.assign(s.p, { x: h.x + 8.6, z: h.z - 8, yaw: 0, speed: 0, y: 0, vy: 0, boost: 100 })
  s.parked = [{ x: h.x + 3, z: h.z - 3, yaw: 0 }]
  s.save.frequency.found[d] = true
  fieldTick(s, 0)
  position(s)
}
