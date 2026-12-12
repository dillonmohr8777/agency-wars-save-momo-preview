import { exchange, validRecord, startFrame, endFrame, awardFight } from './brawl.js'
import { mailTick } from './windways.js'
import { belowTick, validBelow } from './underground.js'
import { validFrequency, fieldTick, fieldCommand, grant, standing, signal } from './frequency.js'
import { validCounty, survey, moveRegion, lookoutTick } from './travel.js'
import { fly, altitude } from './terrain.js'
import { challenge, stageKey, rank } from './navigation.js'
import {
  angle,
  bearing,
  clamp,
  course,
  dist,
  gridPos,
  intersection,
  maze,
  mazeMove,
  nearby,
  random,
  streetMove,
  traffic,
  circuit,
  power,
  spin,
  EDGE,
  S,
  districtOf,
  choose,
} from './city.js'
import { story, gigs, bosses, districts, founders, perks } from './story.js'

export const fresh = () => ({
  v: 1,
  countyWins: [],
  visits: [],
  lookouts: [],
  deliveries: 0,
  mission: 0,
  step: 0,
  hero: 0,
  coins: 0,
  rep: 0,
  kos: 0,
  cards: [],
  time: 0,
  bestCombo: 0,
  parts: [0, 0, 0, 0, 0, 0],
  scores: {},
  jobs: {},
  medals: {},
  liberated: [],
  turf: [],
  tries: 0,
  mark: null,
  clock: 0,
  records: [],
  lighter: false,
  ride: 0,
  model: 0,
})
export const saveSlotPrefix = 'aw.afterhours.1'
export const clone = (v) => JSON.parse(JSON.stringify(v))
export function loadSave(raw) {
  try {
    const a = JSON.parse(raw)
    if (
      a?.v !== 1 ||
      !Number.isInteger(a.mission) ||
      a.mission < 0 ||
      a.mission > story.length ||
      !Number.isInteger(a.step) ||
      a.step < 0 ||
      a.step >= (story[a.mission]?.steps.length || 1) ||
      !Array.isArray(a.parts) ||
      a.parts.length !== 6 ||
      !a.parts.every((x) => Number.isInteger(x) && x >= 0 && x <= 4)
    )
      return null
    for (const k of ['time', 'coins', 'rep', 'hero', 'tries', 'kos', 'clock', 'ride', 'bestCombo'])
      if (!Number.isFinite(a[k]) || a[k] < 0) return null
    if (
      ![a.records, a.turf, a.cards].every(Array.isArray) ||
      !a.scores ||
      typeof a.scores !== 'object' ||
      a.hero > 2
    )
      return null
    if (
      !Number.isInteger(a.hero) ||
      !Number.isInteger(a.ride) ||
      a.ride > 3 ||
      typeof a.lighter !== 'boolean'
    )
      return null
    if (
      a.cards.some((x) => !Number.isInteger(x) || x < 0 || x >= 75) ||
      !Object.values(a.scores).every(Number.isFinite)
    )
      return null
    const validMark = (m) =>
      !m ||
      (Number.isInteger(m.seed) &&
        Number.isInteger(m.idx) &&
        Number.isFinite(m.elapsed) &&
        (m.clock === undefined || Number.isFinite(m.clock)) &&
        (!m.board || Array.isArray(m.board)))
    if (!validMark(a.mark)) return null
    a.model ??= 0
    if (!Number.isInteger(a.model) || a.model < 0 || a.model > 6) return null
    a.countyWins ??= []
    if (
      !Array.isArray(a.countyWins) ||
      new Set(a.countyWins).size !== a.countyWins.length ||
      a.countyWins.some((id) => !validCounty(id))
    )
      return null
    a.visits ??= []
    a.lookouts ??= []
    a.deliveries ??= 0
    if (
      ![a.visits, a.lookouts].every(
        (q, i) =>
          Array.isArray(q) &&
          new Set(q).size === q.length &&
          q.every((x) => Number.isInteger(x) && x >= 0 && x < (i ? 12 : 614)),
      ) ||
      !Number.isInteger(a.deliveries) ||
      a.deliveries < 0
    )
      return null
    a.medals ??= {}
    a.liberated ??= []
    if (
      !Array.isArray(a.liberated) ||
      a.liberated.some((i) => !Number.isInteger(i) || i < 0 || i >= 15) ||
      typeof a.medals !== 'object' ||
      Array.isArray(a.medals) ||
      !Object.values(a.medals).every((v) => Number.isInteger(v) && v >= 1 && v <= 3)
    )
      return null
    a.jobs ??= {}
    if (typeof a.jobs !== 'object' || Array.isArray(a.jobs)) return null
    for (const [id, j] of Object.entries(a.jobs)) {
      if (
        !Number.isInteger(j.index) ||
        String(j.index) !== id ||
        !gigs[j.index] ||
        ![0, 1].includes(j.step) ||
        !Number.isFinite(j.tries) ||
        !Number.isFinite(j.clock) ||
        !validMark(j.mark)
      )
        return null
    }
    if (!validRecord(a.fights)) return null
    if (a.frequency !== undefined && (!validFrequency(a.frequency) || !validBelow(a.frequency.below)))
      return null
    return a
  } catch {
    return null
  }
}
export const cost = (save, i) => perks[i][2] * (save.parts[i] + 1)
export function buy(save, i) {
  const price = cost(save, i)
  if (save.coins < price || save.parts[i] >= 4) return false
  save.coins -= price
  save.parts[i]++
  return true
}
export function context(save, side) {
  const job = side ? gigs[side.index] : story[save.mission]
  const step = side ? side.step : save.step
  return { job, step, beat: job?.steps[step] }
}
export const isRoad = (k) => 'GDRLET'.includes(k)
export const isBattle = (k) => 'BHKY'.includes(k)
export const isMaze = (k) => k === 'M' || k === 'U'
export const isPuzzle = (k) => k === 'P' || k === 'J'
export const maxHealth = (save) => 110 + save.parts[0] * 14
const instant = (s, type, text = '', point = s.p) => s.events.push({ type, text, x: point.x, z: point.z })
const second = (s, point) => s.events.push({ type: 'spark', x: point.x, z: point.z })
const out = (s, why) => {
  if (!s.result) s.result = why
}
const won = (s) => out(s, 'won')
export const dir = (yaw) => [Math.sin(yaw), -Math.cos(yaw)]
export const aim = (x, z) => Math.atan2(x, -z)
export const clockName = (t) =>
  ((Math.floor(t / 60) + 9) % 24).toString().padStart(2, '0') +
  ':' +
  Math.floor(t % 60)
    .toString()
    .padStart(2, '0')
export const cards = Array.from({ length: 75 }, (_, i) => {
  const d = i % 5,
    [, x, z, a, b] = districts[d],
    j = Math.floor(i / 5)
  const p = intersection(
    x + ((j * 3 + Math.floor(j / 7)) % (1 + a - x)),
    z + ((j * 5 + Math.floor(j / 4)) % (1 + b - z)),
  )
  p.x += i === 38 ? -5 : j % 2 ? 7 : -7
  p.z += j % 3 ? 6 : -6
  return p
})
const defaultSpot = intersection(4, 5)
function entry(d, seed) {
  const [, x, z, a, b] = districts[d],
    r = random(seed * 37)
  return intersection(x + Math.floor(r() * (a + 1 - x)), z + Math.floor(r() * (b + 1 - z)))
}
export function start(save, side = null, roam = false) {
  const { job, beat, step } = roam
    ? {
        job: { id: 0, act: 0, name: 'Free ride', district: 0 },
        beat: { kind: 'O', amount: 0, title: 'Explore the city' },
        step: 0,
      }
    : context(save, side)
  const { kind: k, amount } = beat,
    n = job.id < 100 && isRoad(k) ? Math.max(3, Math.round(amount * 0.8)) : amount,
    seed = job.id * 8311 + step * 973 + 4153
  const zone = job.district,
    origin = roam || job.id === 1 ? { ...defaultSpot } : entry(zone, seed)
  const stats = save.parts,
    assisted = save.lighter || (!roam && (side || save).tries >= 3)
  const p = {
    ...origin,
    yaw: 0,
    speed: 0,
    y: 0,
    vy: 0,
    health: maxHealth(save),
    lift: 100,
    boost: 100,
    pulse: 0,
    timeout: 0,
    hurt: 0,
    attack: 0,
    dodge: 0,
    block: false,
    hype: 0,
    chain: 0,
    combo: 0,
    cd: 0,
    grace: 0,
  }
  const hero =
    isMaze(k) || [3, 14, 18, 22, 28, 34, 41].includes(job.id) || (job.id === 43 && step === 8)
      ? 3
      : job.id === 31 || job.id === 42
        ? [1, 0, 2, 0][step % 4]
        : save.hero
  const s = {
    save,
    job,
    beat,
    side,
    step,
    seed,
    k,
    n,
    zone,
    stats,
    assisted,
    hero,
    p,
    origin,
    epic: job.id === 43,
    rand: random(seed),
    roam,
    events: [],
    t: 0,
    active: 0,
    slides: 0,
    crashes: 0,
    misses: 0,
    damage: 0,
    clears: 0,
    hints: 0,
    scan: 0,
    routeAssist: false,
    day: save.time,
    idx: 0,
    foes: [],
    cars: [],
    points: 0,
    view: 0,
    rivals: [],
    coins: 0,
    kos: 0,
    impact: 0,
    blink: 0,
    streak: 0,
    elapsed: 0,
    checkpoint: null,
    record: 0,
    chain: 0,
    heat: 0,
  }
  s.night =
    isMaze(k) || 'DTE'.includes(k) || (!!side && k === 'R') || [9, 12, 26, 40, 41, 42, 43].includes(job.id)
  s.car = isRoad(k)
  if (roam === 'drive') {
    s.startDriving = true
    return survey(s)
  }
  if (roam === 'metro') return survey(s)
  s.ridge = roam === 'trail' || (!roam && k === 'C' && job.id === 1)
  if (s.ridge) {
    s.origin = { x: 0, z: 0 }
    p.x = p.z = 0
    s.parked = []
    s.eventsAt = []
    s.cars = []
    if (roam) {
      s.roamMode = 'walk'
      s.job.name = 'Skyline Trail'
      s.beat.title = 'Reach the twelve signals'
      lookoutTick(s)
    } else s.target = { x: 1.2, z: -13 }
    return s
  }
  if (roam) {
    s.parked = [{ x: p.x + 3, z: p.z - 3, yaw: 0 }]
    s.eventsAt = Array.from({ length: 15 }, (_, i) => ({ ...entry(i % 5, 85 + i * 97), id: i }))
    s.eventsAt = s.eventsAt.filter((q) => !save.liberated.includes(q.id))
    s.roamMode = 'walk'
    s.roamTimer = 0
  } else if (k === 'C') {
    p.z += 6
    s.target = { x: p.x + 0.8, z: p.z - 13 }
  } else if (isRoad(k) || k === 'F') {
    s.route = course(
      seed,
      origin,
      n,
      k === 'F' ? 1 : k === 'G' && job.id === 1 ? 2 : k === 'L' ? 3 : 4,
      districts[zone],
    )
    s.target = s.route[1]
    p.yaw = bearing(p, s.target)
    s.meters = s.route.slice(1).reduce((sum, q, i) => sum + dist(q, s.route[i]), 0)
    s.cargo = 100
    s.clock =
      s.meters / (k === 'F' ? 4 : k === 'R' ? 11.8 : k === 'D' ? 11 : k === 'L' ? 8.7 : 9.3) +
      n * (k === 'L' ? 3.5 : 1.5) +
      10
    if (assisted) s.clock *= 1.6
    if (k === 'G' || job.id === 1) s.clock = 0
    s.timed = s.clock > 0
    if (k === 'T' || k === 'R') s.rival = { ...origin, leg: 0, yaw: p.yaw }
    if (k === 'E') s.heat = Math.min(5, 2 + job.act)
  } else if (isBattle(k)) {
    s.n = k === 'Y' ? 3 : n
    s.node = 100
    s.bar = 0
    s.boss = k === 'Y' ? bosses[n - 1] : null
    s.zoneCenter = { x: p.x, z: p.z - 4 }
    p.z += 3
    s.refill = 0
    s.heat = 1 + job.act
  } else if (isMaze(k)) {
    const room = maze(seed, n)
    Object.assign(s, room)
    Object.assign(p, s.pads[0])
    s.target = s.pads[1]
    s.scan = 4
  } else if (k === 'P') {
    s.puzzle = makeBoard(s)
  } else if (k === 'J') nextSong(s)
  const mark = roam ? null : (side || save).mark
  if (mark?.seed === s.seed && Number.isInteger(mark.idx) && mark.idx >= 0 && mark.idx < s.n) {
    s.idx = mark.idx
    for (const stat of ['slides', 'crashes', 'misses', 'damage', 'clears', 'hints', 'points', 'kos'])
      if (Number.isFinite(mark[stat])) s[stat] = mark[stat]

    s.elapsed = mark.elapsed || 0
    if (s.route) {
      Object.assign(p, s.route[s.idx])
      s.target = s.route[s.idx + 1]
      p.yaw = bearing(p, s.target)
      if (s.rival) Object.assign(s.rival, s.route[s.idx], { leg: s.idx, yaw: p.yaw })
      if (s.clock)
        s.clock = Math.max(
          mark.clock || 0,
          s.route.slice(s.idx + 1).reduce((m, q, i) => m + dist(q, s.route[i + s.idx]), 0) / 11 +
            (s.n - s.idx) * 2 +
            6,
        )
    }
    if (isMaze(k)) {
      Object.assign(p, s.pads[s.idx])
      s.target = s.pads[s.idx + 1]
    }
    if (k === 'P') {
      s.puzzle = makeBoard(s)
      if (
        mark.board?.length === s.puzzle.n ** 2 &&
        mark.board.every((x) => Number.isInteger(x) && x > 0 && x <= 15)
      )
        s.puzzle.board = mark.board.slice()
    }
    if (k === 'J') nextSong(s)
  }
  if (isBattle(k)) spawnWave(s)
  s.view = s.car ? p.yaw : 0
  return s
}
function mark(s, quiet = false) {
  if (s.roam || s.idx >= s.n) return
  s.checkpoint = {
    seed: s.seed,
    idx: s.idx,
    elapsed: s.elapsed + s.t,
    clock: s.clock,
    board: s.puzzle?.board.slice(),
    slides: s.slides,
    crashes: s.crashes,
    misses: s.misses,
    damage: s.damage,
    clears: s.clears,
    hints: s.hints,
    points: s.points,
    kos: s.kos,
  }
  if (!quiet) instant(s, 'save')
}
export function settle(s) {
  if (s.arena) {
    awardFight(s)
    return
  }
  if (s.paid || !s.result) return
  s.paid = true
  const { save, side, job } = s,
    slot = side || save
  if (s.roam) return
  if (s.result !== 'won') {
    slot.tries++
    return
  }
  slot.tries = 0
  slot.mark = null
  slot.step++
  const [met, goal] = challenge(s)
  s.goalText = goal
  s.medal = met && !s.assisted ? 3 : met || !s.assisted ? 2 : 1
  const id = stageKey(s)
  const previous = save.medals[id] || 0
  save.medals[id] = Math.max(previous, s.medal)
  const payout =
    55 + Math.round(s.kos * 5) + s.points + (s.k === 'C' ? 0 : Math.max(0, s.medal - previous) * 25)
  save.coins += payout
  save.rep += 12
  slot.clock += s.t + s.elapsed
  s.payout = payout
  if (s.k === 'K' && !save.turf.includes(s.seed)) save.turf.push(s.seed)
  if (slot.step === job.steps.length) {
    s.complete = true
    s.finishedTime = slot.clock
    const bonus = side ? 250 : 400
    s.payout += bonus
    save.coins += bonus
    save.rep += 40
    if (side) {
      delete save.jobs[side.index]
      save.scores[job.id] = Math.min(slot.clock, save.scores[job.id] ?? Infinity)
    } else {
      save.records.push(slot.clock)
      save.mission++
      save.step = 0
      save.clock = 0
    }
  }
}
function makeBoard(s) {
  return circuit(s.seed + s.idx * 1729, Math.min(6, 3 + Math.floor((s.job.act + s.idx + 1) / 2)))
}
export function tile(s, i, hint = false) {
  if (s.result || s.k !== 'P' || i < 0 || i >= s.puzzle.board.length) return
  const q = s.puzzle
  if (hint) {
    i = q.board.findIndex((v, j) => v !== q.goal[j])
    if (i < 0) return
    q.board[i] = q.goal[i]
    s.hints = (s.hints || 0) + 1
  } else q.board[i] = spin(q.board[i])
  q.cursor = i
  instant(s, 'tick')
  if (power(q.board, q.n).size === q.board.length) {
    instant(s, 'gate', 'Grid online')
    s.idx++
    if (s.idx === s.n) return won(s)
    s.puzzle = makeBoard(s)
  }
  mark(s, true)
}
function nextSong(s) {
  const r = random(s.seed + s.idx * 291)
  s.notes = Array.from({ length: 28 + s.job.act * 4 }, (_, i) => ({
    lane: Math.floor(r() * 4),
    at: 2.6 + i * (0.77 - s.job.act * 0.062) + (i % 4 === 3 ? 0.1 : 0),
  }))
  s.required = Math.ceil(s.notes.length * (s.assisted ? 0.44 : 0.62))
  s.music = 0
  s.hits = 0
  s.note = 0
  s.streak = 0
}
function song(s, dt, keys) {
  const window = (s.assisted ? 0.34 : 0.225) + 0.014 * s.stats[5]
  s.music += dt
  const note = s.notes[s.note]
  if (!note) return
  if (s.music > note.at + 0.74 && s.note === s.notes.length - 1) {
    if (s.hits < s.required) return out(s, 'The crowd lost the beat. Hit the symbol as it touches gold.')
    s.idx++
    if (s.idx === s.n) return won(s)
    nextSong(s)
    mark(s)
    return
  }
  if (note.done) {
    if (s.note < s.notes.length - 1) s.note++
    return
  }
  if (!note.cued && s.music >= note.at) {
    note.cued = true
    instant(s, 'beat', note.lane)
  }
  const diff = s.music - note.at
  if (diff > window || keys.lane !== undefined) {
    const ok = Math.abs(diff) <= window && keys.lane === note.lane
    if (ok) {
      s.hits++
      s.streak++
      instant(s, 'chord', note.lane)
    } else {
      s.streak = 0
      s.misses++
      instant(s, 'miss')
    }
    note.hit = ok
    note.done = true
  }
}
function goal(s) {
  instant(s, 'gate', s.k === 'L' ? 'Delivered' : s.k === 'U' ? 'Freed' : '', s.target)
  s.idx++
  s.points += 3
  if (s.idx === s.n) return won(s)
  s.target = (s.pads || s.route)[s.idx + 1]
  s.late = 0
  mark(s)
}
function recover(s) {
  const p = s.p
  let a = s.route?.[s.idx] || s.pads?.[s.idx] || s.origin
  if (s.roam) a = gridPos(p)
  p.x = a.x
  p.z = a.z
  p.speed = 0
  p.yaw = s.target ? bearing(p, s.target) : 0
  s.view = s.car ? p.yaw : 0
  p.grace = 2
}
function hurt(s, amount, from) {
  const p = s.p
  if (p.grace > 0 || p.dodge > 0) return
  if (p.block && p.parry > 0) {
    p.hype = Math.min(100, p.hype + 24)
    if (from) from.stun = 1.9
    instant(s, 'block', 'Parried')
    return
  }
  const protection = s.frequency ? 1 - s.save.frequency.market.mods.armor * 0.12 : 1
  const damage = amount * protection * (s.assisted ? 0.48 : 1) * (p.block ? 0.18 : 1)
  s.damage += damage
  p.health = Math.max(0, p.health - damage)
  p.grace = 0.62
  p.hurt = 0.23
  s.impact = 0.2
  if (!p.block) {
    p.combo = 0
    instant(s, 'hurt', '−' + Math.ceil(damage))
  } else instant(s, 'block', 'Guard')
  if (!p.health)
    out(
      s,
      s.car
        ? 'The gray cars caught you. Save boost for the straightaways.'
        : s.walls
          ? 'Patrols caught Momo. Pulse before crossing their paths.'
          : 'Try a dodge as the red ring closes.',
    )
}
function collision(s, amount) {
  const p = s.p
  if (p.timeout > 0) return
  s.crashes++
  p.timeout = 1.1
  s.impact = 0.27
  instant(s, 'crash')
  if (s.k === 'L') {
    s.cargo = Math.max(0, s.cargo - amount * (1 - s.stats[4] * 0.13) * (s.assisted ? 0.5 : 1))
    if (!s.cargo) out(s, 'Cargo lost. Slow down before each turn.')
  }
  if (s.k === 'E') hurt(s, amount * 0.57 * (1 - s.stats[4] * 0.13))
}
function drive(s, dt, k) {
  const { p, stats } = s
  let steer = k.x || 0,
    throttle = -(k.z || 0)
  // Steering assist only acts on a turn the player initiates. Preserve full steering in free ride.
  if (!s.roam && s.routeAssist && s.target && throttle > 0) {
    const d = dist(p, s.target),
      next = s.route[s.idx + 2]
    if (next && d < 31 && !k.special) throttle = Math.min(throttle, clamp((d - 3) / 25, 0.36, 0.94))
    if (s.k === 'L' && d < 31 && !k.special) throttle = Math.min(throttle, clamp((d - 4) / 34, 0.15, 0.87))
    const aim = angle(bearing(p, s.target) - p.yaw)
    if (Math.abs(aim) < 0.37 && Math.abs(steer) < 0.12) steer = clamp(aim * 0.98, -0.31, 0.31)
    if (s.turnLock && s.turnLock > s.t && Math.abs(aim) < 0.22 && steer * aim <= 0) steer = 0
    if (!s.turnLock || s.turnLock < s.t) {
      if (Math.abs(steer) > 0.42 && Math.abs(aim) > 0.67 && steer * aim > 0 && dist(p, s.route[s.idx]) < 19)
        s.turnLock = s.t + 1.16
    } else if (Math.abs(aim) > 0.22 && steer * aim >= 0) steer = clamp(aim * 2.7, -1, 1)
  }
  p.steering = steer
  p.braking = !!k.guard || throttle < -0.15
  const nitro = k.special && p.boost > 1 && throttle > 0
  const drift = k.guard && Math.abs(p.speed) > 8
  const turbo = s.frequency ? s.save.frequency.market.mods.boost : 0
  const accel = 14 + stats[1] * 2 + turbo * 1.3
  p.speed += clamp(
    (throttle >= 0 ? (nitro ? 36 + stats[1] + 2 * turbo : 24) : 10) * throttle - p.speed,
    -dt * (throttle < 0 || drift ? 30 : 13),
    dt * (nitro ? 32 : accel),
  )
  if (drift) {
    p.speed *= 1 - dt * 0.49
    if (s.k === 'D' && Math.abs(steer) > 0.3 && !p.drift && s.driftGate !== s.idx) {
      s.clock += 2
      s.driftGate = s.idx
      s.slides++
      instant(s, 'block', 'Slide +2s')
    }
  }
  p.drift = drift
  p.nitro = nitro
  p.boost = clamp(p.boost + (nitro ? -30 + 3 * turbo : drift ? 22 : 5 + 2 * turbo) * dt, 0, 100)
  let turn = (drift ? 3.25 : 2.12) * clamp(Math.abs(p.speed) * 0.22, 0.5, 1)
  p.yaw += steer * dt * turn * (p.speed < -0.1 ? -1 : 1)
  const snap = (Math.round(p.yaw / (Math.PI / 2)) * Math.PI) / 2
  if (Math.abs(steer) < 0.12 && Math.abs(snap - p.yaw) < 0.35) p.yaw += (snap - p.yaw) * Math.min(dt * 7, 1)
  const [a, b] = dir(p.yaw)
  const hit = streetMove(p, p.x + p.speed * dt * a, p.z + p.speed * dt * b, 1.4)
  if (hit && Math.abs(p.speed) > 6) {
    const side =
      Math.abs(a) > 0.9
        ? Math.abs(p.z - nearby(p.z)) < 10.12
        : Math.abs(b) > 0.9 && Math.abs(p.x - nearby(p.x)) < 10.12
    if (!side) {
      collision(s, 10)
      p.speed *= -0.26
    } else {
      p.yaw = snap
      p.speed *= 0.88
    }
  }
  s.view += angle(p.yaw - s.view) * Math.min(1, dt * 6)
  for (const car of s.cars)
    if (dist(p, car) < 2.65 && p.timeout <= 0) {
      if (Math.abs(p.speed) > 8) collision(s, 6)
      p.speed *= 0.48
    }
  if (s.k === 'E' || (s.roam && s.heat > 0)) {
    if (s.rivals.length < Math.min(3, s.heat) && s.t > (s.rivals.length + 1) * 2)
      s.rivals.push({ x: p.x - a * 24, z: p.z - b * 24, yaw: p.yaw })
    for (const car of s.rivals) {
      const distance = dist(p, car)
      if (distance > 75) {
        car.x = p.x - a * 42
        car.z = p.z - b * 42
      }
      car.yaw += angle(bearing(car, p) - car.yaw) * dt * 3
      const [x, z] = dir(car.yaw),
        v = Math.min(26, 10 + s.heat * 0.9 + distance * 0.23)
      if (streetMove(car, car.x + x * v * dt, car.z + z * v * dt, 1) && distance > 22) {
        car.x = p.x - a * 20
        car.z = p.z - b * 20
      }
      if (distance < 3.5) {
        collision(s, 6)
        car.x = p.x - a * 29
        car.z = p.z - b * 29
      }
    }
  }
  if (s.rival) {
    const q = s.rival,
      to = s.route[q.leg + 1]
    if (to) {
      const d = dist(q, to),
        v = (s.k === 'R' ? (s.assisted ? 8 : 10.25 + s.job.act * 0.5) : s.assisted ? 8 : 11) * dt
      q.yaw = bearing(q, to)
      if (d <= v) {
        Object.assign(q, to)
        q.leg++
      } else {
        q.x += ((to.x - q.x) * v) / d
        q.z += ((to.z - q.z) * v) / d
      }
    }
    if (s.k === 'R' && q.leg >= s.n && dist(p, s.target) > 10)
      return out(s, 'The other car finished first. Boost between corners and brake before the turn.')
    if (s.k === 'T') {
      s.late = q.leg > s.idx && dist(q, p) > (s.assisted ? 230 : 155) ? (s.late || 0) + dt : 0
      if (s.late > 8) return out(s, 'Lost the courier. Boost on the straights to catch up.')
    }
  }
  if (!s.roam && dist(p, s.target) < 10) {
    if (s.k !== 'L' || Math.abs(p.speed) < 6) goal(s)
  }
}

function spawnWave(s) {
  const boss = !!s.boss
  const count =
    (s.roam ? 3 : boss ? 2 + s.idx : s.job.id === 1 ? 2 + s.idx : 3 + Math.min(2, s.job.act) + (s.idx % 2)) -
    (s.assisted ? 1 : 0)
  s.node = Math.min(100, s.node + 24)
  s.hazard = null
  s.nextAttack = s.t + 3.2
  s.p.health = Math.min(maxHealth(s.save), s.p.health + 25 + s.stats[0] * 4)
  s.pickup = { x: s.origin.x + (s.idx % 2 ? 6 : -6), z: s.origin.z + 2 }
  for (let i = 0; i < count; i++) {
    const chief = boss && i === 0
    const style = chief ? 5 : (s.zone + s.idx + i) % 5
    const max =
      (chief
        ? 360 + 95 * s.idx + 24 * s.beat.amount
        : (s.job.id === 1 ? 53 : 88 + 14 * s.job.act) + (style === 2 ? 32 : 0)) * (s.assisted ? 0.72 : 1)
    const a = ((i + 0.2 + s.idx * 0.17) * Math.PI * 2) / count
    s.foes.push({
      x: s.origin.x + Math.sin(a) * 8,
      z: s.origin.z - Math.cos(a) * 8,
      yaw: 0,
      id: i,
      max,
      hp: max,
      style,
      chief,
      cd: i * 0.63 + 1.4,
      stun: 0,
      wind: 0,
      hit: 0,
      rest: 0,
      died: 0,
      turn: i % 2 ? 1 : -1,
      pace: chief ? 2.35 : style === 2 ? 1.5 : style === 3 ? 2.9 : 2.35,
    })
  }
  instant(s, 'wave', boss ? s.boss + ' / ' + (s.idx + 1) : 'Wave ' + (s.idx + 1) + ' / ' + s.n)
}
function movement(s, dt, k) {
  const { p } = s,
    x = k.x || 0,
    z = k.z || 0,
    len = Math.min(1, Math.hypot(x, z)),
    momo = s.hero === 3
  if (k.turn) s.view += k.turn * dt * 2.45
  const a = aim(x, z) + s.view
  if ((k.block || (k.guard && !p.holding)) && p.attack <= 0 && p.dodge <= 0) p.parry = 0.205
  p.holding = !!k.guard
  p.block = !!k.guard && p.attack <= 0
  if (k.dodge && p.cd <= 0 && !(p.special && p.attack > 0)) {
    p.dodge = 0.31
    p.cd = isBattle(s.k) || s.roamMode === 'fight' ? 0.64 : 0.88
    p.roll = len > 0.1 ? a : p.yaw + Math.PI
    instant(s, 'dash')
  }
  if (k.jump && p.y === 0 && p.dodge <= 0) {
    p.vy = momo ? 7 : 5.8
    instant(s, 'jump')
  }
  p.vy -= dt * 17
  const soaring =
    s.frequency && !s.errand && s.roamMode !== 'fight' && (momo || s.save.frequency.market.mods.glide)
  if (s.frequency) s.glide = false
  if (soaring && k.jumpHeld && p.lift > 0 && (momo || (p.y > 0.04 && p.vy < 0))) {
    s.glide = true
    const rank = s.save.frequency.market.mods.glide
    p.vy = momo ? clamp((5.5 + rank - p.y) * 3, -1, 5.3) : Math.max(-1.34 + 0.25 * rank, p.vy)
    p.lift = Math.max(0, p.lift - dt * (14 - 2 * rank))
  } else if (s.frequency && p.y === 0) p.lift = Math.min(100, p.lift + dt * 32)
  p.y = Math.max(0, p.y + p.vy * dt)
  if (p.y === 0) p.vy = 0
  p.speed =
    p.dodge > 0
      ? 11
      : len *
        (k.run ? 7.8 : 5.1) *
        (s.hero === 1 ? 1.12 : 1) *
        (p.block ? 0.6 : 1) *
        (p.attack > 0 ? 0.47 : 1)
  if (s.frequency && s.roamMode !== 'fight' && p.dodge <= 0) {
    p.speed *= 1 + 0.075 * s.save.frequency.skills[0]
    if (soaring && k.jumpHeld && p.y > 0.7) p.speed *= 1.7 + 0.18 * s.save.frequency.market.mods.glide
  }
  const [dx, dz] = dir(p.dodge > 0 ? p.roll : a)
  if (len > 0.05 && p.attack <= 0) p.yaw += angle(a - p.yaw) * Math.min(1, dt * 19)
  const u = p.x + dx * p.speed * dt,
    v = p.z + dz * p.speed * dt
  if (s.ridge) fly(s, dt, k.jumpHeld || k.guard, u, v)
  else if (s.walls) mazeMove(s.walls, p, u, v)
  else streetMove(p, u, v)
  if (isBattle(s.k) || (s.frequency && s.roamMode === 'fight')) {
    p.x = clamp(p.x, s.origin.x - 10, s.origin.x + 10)
    p.z = clamp(p.z, s.origin.z - 10, s.origin.z + 10)
  }
}
export function hurdles(s) {
  if (s.k !== 'F') return []
  const a = s.route[s.idx],
    b = s.target
  return [0.32, 0.67].map((t, i) => ({
    x: a.x + (b.x - a.x) * t,
    z: a.z + (b.z - a.z) * t,
    axis: a.x === b.x ? 'z' : 'x',
    id: s.idx * 2 + i,
  }))
}
function sprint(s) {
  const { p } = s
  for (const h of hurdles(s)) {
    if (Math.abs(p[h.axis] - h[h.axis]) < 0.68 && dist(p, h) < 5 && s.last !== h.id) {
      s.last = h.id
      if (p.y < 0.36) {
        if (s.timed) {
          s.clock -= 3
          if (s.clock <= 0) return out(s, 'Out of time. Jump over the striped hurdles to avoid a penalty.')
          instant(s, 'hurt', 'Hurdle −3s')
        }
      } else {
        s.clears++
        s.points += 6
        instant(s, 'block', 'Clear +6')
      }
    }
  }
  if (dist(p, s.target) < 5) goal(s)
}
// A live boss calls a district-specific floor pattern before each burst.
function bossAttack(s) {
  const chief = s.foes.find((f) => f.chief && f.hp > 0)
  if (!chief) {
    s.hazard = null
    return
  }
  if (s.t >= s.nextAttack && !s.hazard) {
    const pattern = (s.beat.amount - 1 + (s.epic ? s.step : 0) + s.idx) % 5
    const { x, z } = s.origin
    const shapes = [
      [{ x: s.p.x, z: s.p.z, r: 4.1 }],
      [
        { x: s.p.x, z, w: 5, d: 21 },
        { x, z: s.p.z, w: 21, d: 5 },
      ],
      [-7, 0, 7].map((a) => ({ x: x + a, z: s.p.z, r: 3.9 })),
      [-4, 4].map((a) => ({ x: x + a, z, w: 5, d: 21 })),
      [
        { x, z: chief.z, w: 21, d: 6 },
        { x: chief.x, z, w: 6, d: 21 },
        { x: s.p.x, z: s.p.z, r: 3 },
      ],
    ][pattern]
    s.hazard = { shapes, at: s.t + (s.assisted ? 2.45 : 1.65) }
    instant(
      s,
      'wave',
      ['Flash mob', 'Cross traffic', 'Collection day', 'Next slide', 'Final offer'][pattern] + ' · Move!',
    )
  }
  if (s.hazard && s.t >= s.hazard.at) {
    for (const q of s.hazard.shapes) {
      if (
        (q.r ? dist(q, s.p) < q.r : Math.abs(s.p.x - q.x) < q.w / 2 && Math.abs(s.p.z - q.z) < q.d / 2) &&
        s.p.y < 0.5
      )
        hurt(s, 14, chief)
      second(s, q)
    }
    s.hazard = null
    s.nextAttack = s.t + 4.1 - s.idx * 0.46
  }
}
function battle(s, dt, k) {
  if (s.boss) bossAttack(s)
  const { foes, p, origin } = s
  if (p.chain <= 0) p.combo = 0
  if (s.pickup && dist(s.pickup, p) < 1.5 && p.health < maxHealth(s.save)) {
    s.pickup = null
    p.health = Math.min(maxHealth(s.save), p.health + 36)
    instant(s, 'gate', 'Coffee +36')
  }
  const alive = exchange(s, dt, k, hurt)
  if (s.arena) {
    endFrame(s)
    return
  }
  if (s.k === 'K' && dist(p, s.zoneCenter) < 4.7) s.bar = Math.min(100, s.bar + dt * (alive.length ? 7 : 22))
  if (!alive.length && !s.result) {
    if (s.roam) {
      s.roamMode = 'walk'
      p.attack = 0
      p.strike = null
      p.special = false
      p.combo = 0
      p.lock = null
      p.answer = 0
      if (s.blockID != null && !s.save.liberated.includes(s.blockID)) s.save.liberated.push(s.blockID)
      s.eventsAt = s.eventsAt.filter((e) => e.id !== s.blockID)
      s.save.coins += 100
      s.save.rep += 20
      s.foes = []
      s.pickup = null
      s.roamTimer = 24
      s.heat = 2
      if (s.frequency) {
        grant(s, 60)
        standing(s.save.frequency, 0, 5)
        standing(s.save.frequency, 2, -2)
        s.nextField = 0
      }
      instant(s, 'gate', 'Block clear +$100')
      return
    }
    if (s.k === 'K' && s.bar < 100) {
      s.target = s.zoneCenter
      return
    }
    s.refill += dt
    if (s.refill > 1.05) {
      s.idx++
      s.target = null
      s.refill = 0
      s.foes = []
      s.bar = 0
      if (s.idx === s.n) return won(s)
      mark(s)
      spawnWave(s)
    }
  }
}
function sneak(s, dt, k) {
  const { p, drones, stats } = s
  const fire = (k.hit || k.heavy || k.special) && p.pulse <= 0
  if (fire) {
    s.scan = 3.1
    p.pulse = 2.7 - 0.29 * stats[3]
    p.flash = 0.43
    instant(s, 'zap')
  }
  for (const [i, q] of drones.entries()) {
    q.disabled -= dt
    if (q.disabled <= 0) {
      const f = (Math.sin(s.t * (0.45 + (i % 3) * 0.15) + i) + 1) * 0.5
      q.x = q.a.x * f + q.b.x * (1 - f)
      q.z = q.a.z * f + q.b.z * (1 - f)
    }
    if (fire && dist(q, p) < 7) {
      q.disabled = 4 + stats[3] * 0.7
      second(s, q)
    }
    if (q.disabled <= 0 && dist(q, p) < 2.85 && p.y < 0.7) hurt(s, 10, q)
  }
  if (dist(p, s.target) < (s.k === 'M' ? 1.95 : 4) && (s.k === 'M' || fire)) {
    p.health = Math.min(maxHealth(s.save), p.health + 14)
    goal(s)
  }
}
export function carNear(s) {
  return [...s.parked, ...s.cars]
    .filter((q) => dist(s.p, q) < 5)
    .sort((a, b) => dist(s.p, a) - dist(s.p, b))[0]
}
function roam(s, dt, k) {
  const p = s.p
  s.roamTimer = Math.max(0, s.roamTimer - dt)
  if (!s.frequency && s.pin && dist(p, s.pin) < 8) {
    s.pin = null
    instant(s, 'gate', 'Arrived')
  }
  if (s.roamTimer <= 0) {
    s.heat = 0
    s.rivals = []
  }
  const night = (Math.floor(s.day / 60) + 9) % 24
  s.night = night >= 18 || night < 6
  if (s.frequency && fieldCommand(s, k, k.action && !!carNear(s))) return
  if (k.action && !s.mail && !s.errand) {
    if (s.car) {
      s.parked = [{ x: p.x, z: p.z, yaw: p.yaw }]
      s.car = false
      s.rivals = []
      p.speed = 0
      streetMove(p, p.x + 2, p.z)
      s.view = 0
    } else {
      const car = carNear(s)
      if (car && s.roamMode !== 'fight') {
        s.car = true
        p.x = car.x
        p.z = car.z
        s.claimed = car.id
        s.parked = []
        s.view = car.yaw
        p.yaw = car.yaw
        p.speed = 0
        if (car.id !== undefined) {
          s.roamTimer = 30
          s.heat = 2
        }
      }
    }
  }
  if (s.car) drive(s, dt, k)
  else {
    movement(s, dt, k)
    if (s.roamMode === 'fight') battle(s, dt, k)
    else if (s.roamTimer <= 0 && !s.mail) {
      const zone = s.eventsAt.find((e) => dist(e, p) < 9)
      if (zone) {
        s.origin = { x: zone.x, z: zone.z }
        s.zone = districtOf(zone)
        s.blockID = zone.id
        s.roamMode = 'fight'
        if (s.frequency) {
          s.n = 1
          s.idx = 0
          s.p.y = s.p.vy = 0
          s.scan = 0
        }
        spawnWave(s)
        if (s.frequency) {
          const f = s.save.frequency
          // A powered block gives Momo a charged team move. Local friends deter a rival.
          if (f.power[s.zone]) p.hype = 100
          if (f.market.rep[0] >= 20 && s.foes.length > 1) s.foes.pop()
          if (f.market.rep[2] >= 20) for (const enemy of s.foes) enemy.cd += 1.7
        }
      }
    }
  }
}
// Real input and the replay harness share this simulation. No level skips or wall-clock waits.
export function tick(s, dt, k = {}) {
  if (s.result) return
  if ((isBattle(s.k) || s.roamMode === 'fight') && s.freeze > 0) {
    // Preserve one tap throughout the short impact hold, even on a low frame rate.
    const frozen = Math.min(s.freeze, dt)
    s.freeze -= frozen
    dt -= frozen
    if (dt <= 0) {
      for (const button of ['pressedAttack', 'heavy', 'hit', 'special', 'dodge', 'jump', 'block', 'guard'])
        if (k[button]) (s.buffered ??= {})[button] = true
      return
    }
  }
  if (s.buffered) {
    k = { ...k, ...s.buffered }
    s.buffered = null
  }
  s.punchZoom = Math.max(0, (s.punchZoom || 0) - dt * 4.9)
  s.t += dt
  s.scan = Math.max(0, s.scan - dt)
  s.save.time += dt
  s.day += dt
  s.impact = Math.max(0, s.impact - dt)
  const { p } = s
  for (const key of ['grace', 'pulse', 'hurt', 'attack', 'chain', 'cd', 'dodge', 'timeout', 'parry', 'flash'])
    p[key] = Math.max(0, (p[key] || 0) - dt)
  if (s.arena && startFrame(s, dt, k)) return
  if (s.underground) return belowTick(s, dt, k)
  if (s.metro) {
    moveRegion(s, dt, k)
    return
  }
  if (s.ridge) {
    if (k.reset) {
      s.p.x = 0
      s.p.z = 0
      s.p.y = 0
      s.p.vy = 0
      s.view = 0
    }
    movement(s, dt, k)
    if (s.roam) lookoutTick(s)
    else if (dist(p, s.target) < 2.7) won(s)
    return
  }
  if (k.reset && !s.mail && !s.arena && s.roamMode !== 'fight') recover(s)
  if (s.k === 'P') return
  if (s.k === 'J') return song(s, dt, k)
  if (s.timed) {
    s.clock -= dt
    if (s.clock <= 0) return out(s, 'Out of time. Use the straightaways and brake before the bends.')
  }
  if (!s.walls && !isBattle(s.k))
    s.cars = traffic(p, s.t).filter((q) => q.id !== s.claimed && (s.roam || s.car || dist(p, q) > 4))
  if (s.roam) {
    roam(s, dt, k)
    if (s.frequency) {
      if (s.result) {
        // Respawn at the edge of the encounter. A loss cannot advance the old campaign.
        const home = s.save.frequency.pos
        Object.assign(p, { x: home.x, z: home.z, y: 0, vy: 0, speed: 0, health: maxHealth(s.save), grace: 3 })
        s.car = false
        s.foes = []
        s.rivals = []
        s.pickup = null
        s.roamTimer = 14
        s.roamMode = 'walk'
        s.heat = 0
        s.result = null
        s.view = home.view
        signal(s, 'gate', 'Regrouped · The block is still contested')
      }
      if (s.mail) mailTick(s, dt, k)
      if (s.t >= s.nextField) fieldTick(s, dt, !s.car && !!carNear(s))
      else fieldTick(s, dt)
    }
  } else if (s.car) drive(s, dt, k)
  else {
    movement(s, dt, k)
    if (isBattle(s.k)) battle(s, dt, k)
    if (s.walls) sneak(s, dt, k)
    if (s.k === 'F') sprint(s)
    if (s.k === 'C' && dist(p, s.target) < 2.75) won(s)
  }
  if (!s.walls && !isBattle(s.k) && !s.mail && !s.underground) {
    for (let i = 0; i < cards.length; i++)
      if (Math.abs(cards[i].x - p.x) < 3 && dist(cards[i], p) < 3 && !s.save.cards.includes(i)) {
        s.save.cards.push(i)
        s.save.coins += 50
        if (s.frequency) grant(s, 12)
        instant(s, 'gate', 'Calling card +$50')
      }
  }
}
export function stageText(s) {
  const { k, p } = s
  if (s.metro)
    return s.mapError
      ? 'Move back or retry map'
      : s.courier
        ? 'Courier · ' + (s.courier.index + 1) + ' / 3'
        : s.flying
          ? 'Momo lift · G to land'
          : s.car
            ? 'Cruise · exit car'
            : 'Walk · map for places'
  if (s.ridge) return s.roam ? s.save.lookouts.length + ' / 12 signals' : 'Reach Momo on the ridge'
  if (s.car) {
    if (s.roam) return s.heat ? 'Shake the patrol' : 'Explore the city'
    if (s.k === 'L' && dist(p, s.target) < 18) return 'Brake to make the drop'
    return ['Gate', 'Stop', 'Flag'][k === 'L' ? 1 : 0] + ' ' + (s.idx + 1) + ' / ' + s.n
  }
  if (isBattle(k) || s.roamMode === 'fight') {
    if (s.target) return 'Hold the gold circle'
    const alive = s.foes.filter((f) => f.hp > 0).length
    return (s.boss || 'Wave') + ' ' + (s.idx + 1) + ' / ' + s.n + '   ·   ' + alive + ' left'
  }
  if (s.roam)
    return carNear(s)
      ? 'Take the wheel'
      : s.eventsAt.length
        ? 'Find a car or a red block'
        : 'All 15 blocks are yours'
  if (k === 'C') return 'Walk to the gold circle'
  if (k === 'J') return s.hits + ' / ' + s.required + ' hits'
  if (k === 'P') return 'Board ' + (s.idx + 1) + ' / ' + s.n
  return (k === 'F' ? 'Flag' : k === 'U' ? 'Bot' : 'Relay') + ' ' + (s.idx + 1) + ' / ' + s.n
}
