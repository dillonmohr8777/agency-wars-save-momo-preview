// Radio Underground. Geometry and collision share these metre coordinates.
import { angle, clamp, dist } from './city.js'
export const belowNames = ['The listening room', 'The spillway', 'The dead letter']
const runs = [['echo'], ['coil', 'echo'], ['duet', 'coil', 'echo']]
const stamps = [
  [0, 2, 1],
  [2, 0, 1, 2],
  [1, 0, 2, 0, 1],
]
const sets = {
  echo: [
    [-4.5, -8],
    [0, -12],
    [4.5, -8],
  ],
  coil: [
    [-4.5, -7],
    [0, -7],
    [0, -13],
    [4.5, -13],
  ],
  duet: [
    [-5, -5],
    [4, -10],
    [-4, -15],
  ],
}
const triple = (v, check) => Array.isArray(v) && v.length === 3 && Array.from(v).every(check)
const yesNo = (v) => typeof v === 'boolean'
export function validBelow(b) {
  return (
    b === undefined ||
    !!(
      b &&
      triple(b.cleared, yesNo) &&
      triple(b.secrets, yesNo) &&
      triple(b.best, (t, i) => Number.isFinite(t) && t >= 0 && t > 0 === b.cleared[i])
    )
  )
}
function room(kind, i, level) {
  const z = -i * 30
  const nodes = sets[kind].map(([x, dz], index) => ({ x, z: z + dz, index, lit: false }))
  return {
    z,
    kind,
    nodes,
    code: stamps[level],
    solved: false,
    bridge: 0,
    progress: 0,
    timer: 0,
    fails: 0,
    cart: { x: nodes[0].x, z: nodes[0].z },
    flash: 0,
  }
}
export function enterBelow(s, d) {
  const level = d === 4 ? 2 : d >= 2 ? 1 : 0
  const f = s.save.frequency
  f.below ??= { cleared: [false, false, false], secrets: [false, false, false], best: [0, 0, 0] }
  const stations = runs[level].map((kind, i) => room(kind, i, level))
  const exit = { x: 0, z: -30 * stations.length - 2 }
  const entrance = { x: 0, z: 3.7 }
  const cache = { x: level === 1 ? -6.6 : 6.6, z: stations.at(-1).z - 15.0, y: 2.1, color: '#ffc145' }
  const drones = stations.map((a, i) => ({
    id: i,
    x: 1.75,
    z: a.z - 11,
    stun: 0,
    watch: 0,
    rest: 1.8,
    burst: 0,
    ally: false,
  }))
  s.underground = {
    level,
    d,
    stations,
    exit,
    entrance,
    cache,
    zone: 0,
    checkpoint: 0,
    drones,
    receipt: '',
    misses: 0,
    health: s.p.health,
    clue: !!f.tapes[d] || f.ending === 'underground',
    pulse: null,
    revealed: 0,
    elapsed: 0,
  }
  s.frequency = false
  s.hero = 3
  s.parked = []
  s.eventsAt = []
  s.roamMode = 'walk'
  s.night = true
  s.car = false
  s.view = 0
  s.job.name = belowNames[level]
  Object.assign(s.p, { x: 0, z: 0, y: 0, vy: 0, yaw: 0, lift: 100 })
  s.field = { place: belowNames[level], task: 'Follow the signal', count: '', interact: '', points: [] }
  guide(s)
  return s
}
const event = (s, type, text = '') => s.events.push({ type, text, x: s.p.x, z: s.p.z })
const rewards = ['copper', 'glass', 'cloth']
function prize(s, secret) {
  const f = s.save.frequency,
    { level } = s.underground
  const amount = secret ? 2 : 3 + level,
    item = secret ? (level + 2) % 3 : level
  const xp = secret ? 35 : 75 + 25 * level
  f.market.stock[item] = Math.min(999999, f.market.stock[item] + amount)
  const skill = Math.floor(f.xp / 100)
  f.xp = Math.min(100000000, f.xp + xp)
  return (
    '+' +
    xp +
    ' XP · +' +
    amount +
    ' ' +
    rewards[item] +
    (Math.floor(f.xp / 100) > skill ? ' · Skill point' : '')
  )
}

function leave(s, completed) {
  const u = s.underground,
    b = s.save.frequency.below,
    i = u.level
  s.exited = true
  if (!completed) {
    u.receipt = 'Back at street level'
    return
  }
  const time = Math.max(0.01, Math.round(u.elapsed * 100) / 100)
  const faster = b.cleared[i] && time < b.best[i]
  u.receipt = !b.cleared[i]
    ? 'On air · ' + prize(s, false)
    : (faster ? 'New record' : 'Back on air') + ' · ' + time.toFixed(1) + 's'
  b.cleared[i] = true
  b.best[i] = b.best[i] ? Math.min(time, b.best[i]) : time
  event(s, 'chapter')
}

function reset(s, reason) {
  const u = s.underground,
    p = s.p
  const restore = reason !== 'Checkpoint'
  Object.assign(p, { x: 0, z: -30 * u.checkpoint, y: 0, vy: 0, yaw: 0, lift: 100, grace: 2.5, speed: 0 })
  if (restore) {
    p.health = u.health
    u.misses++
  }
  s.view = 0
  u.zone = Math.min(u.checkpoint, u.level)
  event(s, restore ? 'hurt' : 'gate', reason)
}

function move(s, dt, k) {
  const u = s.underground,
    p = s.p
  if (k.reset) return reset(s, 'Checkpoint')
  const mods = s.save.frequency.market.mods
  s.view = angle(s.view + clamp(k.turn || 0, -1, 1) * dt * 2.35)
  const x = k.x || 0,
    z = k.z || 0,
    len = Math.min(1, Math.hypot(x, z))
  const yaw = Math.atan2(x, -z) + s.view
  p.speed = len * (k.run ? 8.35 : 5.65) * (1 + s.save.frequency.skills[0] * 0.055)
  if (len > 0.01) p.yaw = angle(p.yaw + angle(yaw - p.yaw) * (1 - Math.exp(-19 * dt)))
  const oldZ = p.z
  p.x = clamp(p.x + p.speed * dt * Math.sin(yaw), -7.56, 7.56)
  p.z = clamp(p.z - p.speed * dt * Math.cos(yaw), u.exit.z - 0.96, 4)
  const firstClosed = u.stations.find((a) => !a.solved || a.bridge < 1)
  if (firstClosed) p.z = Math.max(firstClosed.z - 17.15, p.z)
  // Approach the canal through the airlock, never through the relay racks.
  for (const room of u.stations) {
    const lip = room.z - 17.86
    if (Math.abs(p.x) > 1.63 && Math.abs(p.z - lip) < 0.83) {
      if (Math.abs(oldZ - lip) > 0.82) p.z = lip + Math.sign(oldZ - lip) * 0.83
      else p.x = Math.sign(p.x) * 1.63
    }
  }
  u.zone = Math.min(Math.floor((4 - p.z) / 30), u.level)
  const a = u.stations[u.zone],
    gap = a.z - p.z > 18 && a.z - p.z < 26
  const floor = !gap || (Math.abs(p.x) <= 1.8 && a.bridge >= 1)
  if (k.jump && p.y === 0 && floor) {
    p.vy = 6.7
    event(s, 'jump')
  }
  if (k.jumpHeld && p.lift > 0 && p.y >= -0.03) {
    p.vy = clamp((2.66 + 0.2 * mods.glide - p.y) * 3.6, -2, 6.25)
    p.lift = Math.max(0, p.lift - dt * (19 - mods.glide * 2))
  } else p.vy -= dt * 18
  p.y += p.vy * dt
  if (floor && p.y <= 0) {
    p.y = p.vy = 0
    p.lift = Math.min(100, p.lift + dt * 42)
  }
  if (p.y < -1.28) return reset(s, 'Back on the platform')
  if (p.z <= a.z - 26.45 && a.solved && u.checkpoint <= u.zone) u.checkpoint = u.zone + 1
  if (u.zone > u.checkpoint) u.checkpoint = u.zone
}

const near = (p, q, r = 1.8) => dist(p, q) < r && p.y < 1.75
const numberLine = (a) => a.code.map((i) => i + 1).join(' › ')
function behind(a) {
  const from = a.nodes[a.progress],
    to = a.nodes[a.progress + 1]
  const scale = 1.85 / dist(from, to)
  return { x: from.x + (from.x - to.x) * scale, z: from.z + (from.z - to.z) * scale }
}
const cartReady = (a, p) => !a.timer && near(p, behind(a), 1.5)
function focus(a, p) {
  if (a.solved) return null
  if (a.kind === 'coil') return cartReady(a, p) ? a.nodes[a.progress] : null
  return a.nodes.find((n) => near(p, n) && (a.kind === 'echo' || !n.lit))
}

function guide(s) {
  const { p, field } = s,
    u = s.underground,
    a = u.stations[u.zone]
  const hasSecret = s.save.frequency.below.secrets[u.level]
  const best = s.save.frequency.below.best[u.level]
  field.place = belowNames[u.level] + '  /  ' + (u.zone + 1) + ' of ' + u.stations.length
  field.interact = ''
  field.count = ''
  field.points = !hasSecret && (u.clue || u.revealed > 0 || dist(p, u.cache) < 5.3) ? [u.cache] : []
  field.near = null
  if (a.solved) {
    field.task = a.bridge < 1 ? 'Bridge extending' : 'Cross the bridge'
    field.count = 'Stay between the amber rails'
    s.target = { x: 0, z: a.z - (Math.abs(p.x) > 1.55 && p.z > a.z - 18 ? 16.2 : 27) }
    if (u.zone === u.level && p.z <= a.z - 24) {
      field.task = 'Broadcast the signal'
      field.count = p.y >= 1.75 ? 'Land beside the booth' : 'Use the booth to return'
      s.target = u.exit
      if (near(p, u.exit, 2.5)) field.interact = 'Go on air'
    }
  } else {
    const q = focus(a, p)
    field.near = q
    if (a.kind === 'echo') {
      const next = a.code[a.progress]
      field.task = 'Play ' + numberLine(a)
      field.count =
        (a.fails || u.clue ? 'Next · Pad ' + (next + 1) : 'Use the numbered pads') +
        '  /  ' +
        a.progress +
        ' of ' +
        a.code.length
      field.interact = q ? 'Play pad ' + (q.index + 1) : ''
      s.target = a.nodes[next]
    } else if (a.kind === 'coil') {
      field.task = 'Push the battery'
      field.count = 'Stand on the arrow · ' + a.progress + ' of ' + (a.nodes.length - 1)
      field.interact = q ? 'Push battery' : ''
      s.target = behind(a)
    } else {
      const left = a.nodes.filter((n) => !n.lit).sort((l, r) => dist(p, l) - dist(p, r))
      s.target = left[0]
      field.task = 'Leave three echoes'
      field.count =
        a.timer > 0
          ? a.progress + '/3 held · ' + a.timer.toFixed(1) + 's left'
          : 'Use each pad before time runs out'
      field.interact = q ? 'Leave echo' : ''
    }
  }
  if (!hasSecret && u.zone === u.level && dist(p, u.cache) < 2.55) {
    field.task = 'Hidden reel'
    field.count = 'Hover and use the reel'
    if (p.y > 1.08) field.interact = 'Recover reel'
    s.target = u.cache
  }
  if (near(p, u.entrance, 1.65)) field.interact = 'Return to street'
  if (a.solved && a.bridge < 1) field.count = 'Wait for the amber rails'
  const eye = u.drones[u.zone]
  if (!a.solved) {
    if (eye.watch > 0) field.count = p.pulse > 0 ? 'Move out of the red ring' : 'Pulse to stun the listener'
    else if (eye.stun > 0 && !field.interact) {
      if (near(p, eye, 2.3)) field.interact = 'Retune listener'
      field.count = 'Get close to recruit it · ' + Math.ceil(eye.stun) + 's'
    } else if (!field.interact && p.y >= 1.75 && s.target && dist(p, s.target) < 2.5)
      field.count = 'Land to use the controls'
  }
  if (best > 0 && a.solved && a.bridge === 1 && p.y < 1.75 && s.target !== u.cache)
    field.count = u.elapsed.toFixed(1) + 's · Best ' + best.toFixed(1) + 's'
  s.beat.title = field.task
}

function complete(s, a) {
  a.solved = true
  for (const n of a.nodes) n.lit = true
  a.timer = 0
  const eye = s.underground.drones[s.underground.zone]
  eye.watch = 0
  eye.stun = 0
  s.p.lift = 100
  event(s, 'relay')
  event(s, 'gate', 'Signal locked · Bridge online')
}
function interact(s, k, pulse) {
  const u = s.underground,
    a = u.stations[u.zone],
    p = s.p,
    b = s.save.frequency.below
  if (k.action) {
    if (near(p, u.entrance, 1.65)) return leave(s, false)
    if (a.solved && near(p, u.exit, 2.5)) return leave(s, true)
    if (!b.secrets[u.level] && dist(p, u.cache) < 2.55 && p.y > 1.08) {
      b.secrets[u.level] = true
      event(s, 'super', 'Lost reel · ' + prize(s, true))
      return
    }
  }
  if (a.solved || (!k.action && !(pulse && a.kind === 'coil'))) return
  const q = focus(a, p)
  if (!q) {
    const eye = u.drones[u.zone]
    // A tuned listener switches sides for this chamber. It can find a reel
    // even if the player did not recover the surface recording.
    if (k.action && eye.stun > 0 && near(p, eye, 2.3)) {
      eye.stun = 0
      eye.ally = true
      u.clue = true
      p.lift = 100
      p.health = Math.min(u.health, p.health + 30)
      if (a.kind === 'duet' && a.timer > 0) a.timer += 3
      event(s, 'tune')
      event(
        s,
        'gate',
        u.zone === u.level && !b.secrets[u.level]
          ? 'Follow the teal eye to a reel'
          : 'Retuned · Battery full',
      )
      return
    }
    if (a.kind === 'coil' && !a.timer && dist(p, a.cart) < 3) event(s, 'gate', 'Stand behind the battery')
    return
  }
  if (a.kind === 'echo') {
    if (a.code[a.progress] === q.index) {
      a.progress++
      q.lit = true
      event(s, 'chord', q.index)
      if (a.progress === a.code.length) complete(s, a)
    } else {
      a.fails++
      a.flash = 0.52
      a.progress = a.code[0] === q.index ? 1 : 0
      a.nodes.forEach((n) => {
        n.lit = !!a.progress && n === q
      })
      event(s, 'hurt', 'Rewind · Start at ' + (a.code[0] + 1))
    }
  } else if (a.kind === 'duet') {
    if (!a.progress) a.timer = 7.6 + Math.min(8, a.fails * 1.5) + (u.clue ? 3 : 0)
    q.lit = true
    a.progress++
    event(s, 'tune')
    if (a.progress === a.nodes.length) complete(s, a)
  } else {
    a.timer = 0.62
    a.nodes[a.progress].lit = true
    event(s, 'dash')
  }
}
function advance(s, a, dt) {
  a.flash = Math.max(0, a.flash - dt)
  if (a.solved) {
    a.bridge = Math.min(1, a.bridge + dt * 0.84)
    return
  }
  if (!a.timer) return
  a.timer = Math.max(0, a.timer - dt)
  if (a.kind === 'coil') {
    const start = a.nodes[a.progress],
      end = a.nodes[a.progress + 1]
    const t = 1 - a.timer / 0.62,
      mix = t * t * (3 - 2 * t)
    a.cart.x = start.x + (end.x - start.x) * mix
    a.cart.z = start.z + (end.z - start.z) * mix
    if (!a.timer) {
      a.progress++
      event(s, 'tune')
      if (a.progress === a.nodes.length - 1) complete(s, a)
    }
  } else if (!a.timer) {
    a.fails++
    a.flash = 0.52
    a.progress = 0
    a.nodes.forEach((n) => {
      n.lit = false
    })
    event(s, 'hurt', 'Echo faded · Extra time added')
  }
}
function blast(s) {
  const p = s.p,
    u = s.underground
  if (p.pulse > 0 || p.y < 0) return false
  p.pulse = 2 - s.save.frequency.skills[2] * 0.2
  p.flash = 0.56
  u.pulse = { x: p.x, z: p.z, y: p.y }
  u.revealed = 6
  let muted = false
  for (const drone of u.drones)
    if (!drone.ally && !u.stations[drone.id].solved && dist(p, drone) < 6.2) {
      drone.watch = 0
      drone.stun = 4.4 + (s.save.frequency.market.rep[1] >= 10 ? 1.6 : 0)
      muted = true
    }
  event(s, 'zap')
  if (muted && !u.stations[u.zone].solved) event(s, 'gate', 'Listener stunned')
  return true
}
function watch(s, e, dt) {
  const p = s.p,
    u = s.underground,
    a = u.stations[e.id]
  e.rest = Math.max(0, e.rest - dt)
  e.stun = Math.max(0, e.stun - dt)
  e.burst = Math.max(0, e.burst - dt)
  if (e.ally) {
    const reel = e.id === u.level && !s.save.frequency.below.secrets[u.level]
    const x = (reel ? u.cache.x * 0.77 : 3.4) - e.x,
      z = (reel ? u.cache.z + 1.25 : a.z - 15.4) - e.z
    const rate = Math.min(1, (dt * 3.4) / Math.max(0.012, Math.hypot(x, z)))
    e.x += x * rate
    e.z += z * rate
    return
  }
  if (a.solved || e.stun) return
  if (e.watch > 0) {
    e.watch = Math.max(0, e.watch - dt)
    if (!e.watch) {
      e.burst = 0.42
      e.rest = 3.6 - u.level * 0.5
      if (dist(p, e) < 3.35 && p.y < 1.65 && p.grace <= 0) {
        const hit = Math.ceil(
          (18 + u.level * 5) * (1 - s.save.frequency.market.mods.armor * 0.12) * (s.assisted ? 0.55 : 1),
        )
        p.health = Math.max(0, p.health - hit)
        p.grace = 1.8
        p.hurt = 0.42
        if (!p.health) return reset(s, 'Signal lost · Checkpoint')
        event(s, 'hurt', 'Static · −' + hit)
      }
    }
    return
  }
  const phase = u.elapsed * (0.72 + u.level * 0.1) + e.id * 1.8
  const goalX = Math.sin(phase) * 4.55,
    goalZ = a.z - 9.3 + Math.cos(phase * 1.5) * 3
  const range = dist(p, e)
  const pursue = range < 5 && range > 2.9 && e.id === u.zone && !e.rest
  const x = (pursue ? p.x : goalX) - e.x,
    z = (pursue ? p.z : goalZ) - e.z
  const t = Math.min(1, (dt * (2 + u.level * 0.3)) / Math.max(0.01, Math.hypot(x, z)))
  e.x += x * t
  e.z += z * t
  if (!e.rest && range < 3 && p.grace <= 0 && p.y < 1.65) e.watch = 1.4 - u.level * 0.19
}

export function belowTick(s, dt, k = {}) {
  if (s.exited) return
  const u = s.underground
  u.elapsed += dt
  u.revealed = Math.max(0, u.revealed - dt)
  for (const a of u.stations) advance(s, a, dt)
  move(s, dt, k)
  const pulse = (k.hit || k.special) && blast(s)
  interact(s, k, pulse)
  if (!s.exited) for (const e of u.drones) watch(s, e, dt)
  guide(s)
}
