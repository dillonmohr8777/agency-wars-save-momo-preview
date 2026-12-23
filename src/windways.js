// Optional post flights in The Last Frequency. Only five best deliveries
// persist. The route, gate motion and current are regenerated for each run.
import { S, angle, bearing, clamp, dist, nearby, streetMove } from './city.js'
import { hubs } from './frequency.js'

export const routes = [
  {
    title: 'First edition',
    course: 'NWS',
    par: 17,
    item: 2,
    launch: 'Iris • The morning papers got loose.',
    inAir: [
      'Iris • Look, the ink is still wet.',
      'Iris • That page was blank at sunrise.',
      'Iris • That’s tomorrow’s front page.',
    ],
    reply: 'Iris • We saved you a byline.',
  },
  {
    title: 'The encore',
    course: 'NESW',
    par: 24,
    item: 0,
    launch: 'Kit • Find the last three requests.',
    inAir: [
      'Kit • That one’s from my first show.',
      'Kit • My old address. Who sent that?',
      'Kit • Wait. That’s my handwriting.',
    ],
    reply: 'Kit • One more song, then.',
  },
  {
    title: 'Bell run',
    course: 'SWSEN',
    par: 29,
    item: 1,
    launch: 'Sol • Three riders never signed out.',
    inAir: [
      'Sol • That stamp belonged to my dad.',
      'Sol • The old bypass is still open.',
      'Sol • I can hear his bike bell.',
    ],
    reply: 'Sol • The old route lives.',
  },
  {
    title: 'Lights out',
    course: 'NESESW',
    par: 36,
    item: 1,
    launch: 'Wynn • The credits fell off the marquee.',
    inAir: [
      'Wynn • The ushers come first.',
      'Wynn • Save a line for the night crew.',
      'Wynn • My name too? You remembered.',
    ],
    reply: 'Wynn • Everybody gets a credit.',
  },
  {
    title: 'Return address',
    course: 'NWSSENE',
    par: 42,
    item: 0,
    launch: 'Rue • This mail has no return address.',
    inAir: [
      'Rue • A picture of Pier Four.',
      'Rue • There’s a blue thumbprint.',
      'Rue • Momo, you sent these.',
    ],
    reply: 'Rue • Welcome home, Momo.',
  },
]
const vectors = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }
const medals = ['', 'Bronze', 'Silver', 'Gold']
const resources = ['copper', 'glass', 'cloth']
const score = (d, n) =>
  n === 0 ? 0 : n < 0 ? 1 : n <= 100 * routes[d].par ? 3 : n <= 145 * routes[d].par ? 2 : 1

// 0 is unflown, -1 is an untimed delivery. All other entries are integer
// centiseconds. No imported totals or reward flags can be cashed repeatedly.
export function validMail(x) {
  return (
    x === undefined ||
    (Array.isArray(x) &&
      x.length === 5 &&
      Array.from(x).every((n) => Number.isSafeInteger(n) && (n === 0 || n === -1 || (n >= 100 && n <= 1e9))))
  )
}
export function mailScore(save, d) {
  const n = save.frequency?.mail?.[d]
  return !n ? 'Unflown' : n === -1 ? 'Delivered' : medals[score(d, n)] + ' · ' + (n / 100).toFixed(1) + 's'
}

function gatesFor(d) {
  const hub = hubs[d],
    { course } = routes[d]
  const gates = []
  let x = hub.x,
    z = hub.z
  const add = (x, z, base) => gates.push({ x, z, base, y: base, d, kind: 'mail', index: gates.length })
  const north = course[0] === 'N'
  // The relay is on the east pavement at z - 36. The first ring is
  // reachable from that pavement without crossing a lot or moving a player.
  add(x, z - (north ? 57 : 16), 3.35)
  if (north) z -= S
  add(x, z, 4.08)
  for (const dir of course.slice(1)) {
    const [dx, dz] = vectors[dir]
    // The El and the strings of festival lights cross the vertical
    // streets. Keep the rings and the courier below their supports.
    const low = dz && (d === 0 || d === 2)
    add(x + dx * S * 0.5, z + dz * S * 0.5, low ? 3.22 : 4.94)
    x += dx * S
    z += dz * S
    add(x, z, 3.51 + ((gates.length + 2 * d) % 5) * 0.27)
  }
  for (let i = 0; i < 3; i++) gates[Math.floor(((gates.length - 1) * (i + 0.45)) / 3)].letter = i + 1
  for (const [i, g] of gates.entries()) {
    const next = gates[i + 1]
    g.yaw = bearing(gates[i - 1] || hub.relay, g)
    g.exit = next ? bearing(g, next) : g.yaw
    g.turn = angle(g.exit - g.yaw)
    g.finish = !next
    g.name = g.finish ? 'Air post' : g.letter ? 'Letter ' + g.letter : 'Wind ring ' + (i + 1)
  }
  return gates
}

export function startFlight(s, d, timed = true) {
  if (!s.frequency || !Number.isInteger(d) || !routes[d] || !s.save.frequency.power[d])
    return 'Power this relay first.'
  if (s.car || s.roamMode === 'fight' || s.underground || dist(s.p, hubs[d].relay) > 4.1)
    return 'Start on foot beside the powered relay.'
  if (s.mail) return 'A delivery is already in flight.'
  if (s.errand) return 'Finish the courier job first.'
  const route = routes[d],
    gates = gatesFor(d)
  s.mail = {
    d,
    title: route.title,
    timed: !!timed,
    par: route.par,
    time: 0,
    gates,
    index: 0,
    letters: 0,
    chain: 0,
    started: false,
    wind: 0,
    tail: 0,
    manual: 0,
    recover: false,
    flash: 0,
    closest: Infinity,
  }
  s.hero = 3
  const p = s.p
  p.yaw = s.view = bearing(p, gates[0])
  p.lift = 100
  p.dodge = p.attack = p.speed = 0
  s.nextField = 0
  s.pin = gates[0]
  return s.save.frequency.mail?.[d] ? 'Replay · ' + route.title : route.launch
}

// `said` is the part a person speaks, written "Name • line". The rest of the text is a caption.
function say(s, text, type = 'gate', said = '') {
  s.events.push({ type, text, x: s.p.x, z: s.p.z, ...(said && { said }) })
}

// A recovery cue follows an open street to an intersection, never a
// diagonal through a storefront. The missed ring remains the active gate.
function guidance(p, g) {
  const x = nearby(p.x),
    z = nearby(p.z)
  const alignedX = Math.abs(g.x - x) < 0.1 && Math.abs(p.x - x) < 11.5
  const alignedZ = Math.abs(g.z - z) < 0.1 && Math.abs(p.z - z) < 11.5
  if (alignedX || alignedZ || dist(p, g) < 10) return g
  const horizontal = { x: nearby(g.x), z },
    vertical = { x, z: nearby(g.z) }
  const opts = []
  if (Math.abs(z - p.z) < 11.5 && dist(p, horizontal) > 3) opts.push(horizontal)
  if (Math.abs(x - p.x) < 11.5 && dist(p, vertical) > 3) opts.push(vertical)
  if (!opts.length) return g
  const q = opts.sort((a, b) => dist(p, a) + dist(a, g) - dist(p, b) - dist(b, g))[0]
  return { ...q, y: 3.7, name: 'Rejoin route', kind: 'mail', d: g.d }
}

export function mailObjective(s) {
  const m = s.mail
  if (!m) return null
  const g = m.gates[m.index],
    target = m.guide || g
  const task =
    target !== g
      ? 'Rejoin the route'
      : m.recover
        ? 'Recover ring ' + (m.index + 1)
        : !m.started || s.p.y < 0.55
          ? 'Fly forward'
          : g.finish
            ? 'Deliver the letters'
            : Math.abs(g.turn) > 1
              ? g.turn > 0
                ? 'Bank right'
                : 'Bank left'
              : g.letter
                ? 'Catch the letter'
                : 'Ride the current'
  const timer = m.timed ? ' · ' + (m.time > m.par ? '+' : '') + Math.ceil(Math.abs(m.par - m.time)) + 's' : ''
  return { task, count: m.index + '/' + m.gates.length + ' rings · ' + m.letters + '/3 mail' + timer, target }
}

function deliver(s, m) {
  const f = s.save.frequency,
    d = m.d,
    route = routes[d]
  const results = (f.mail ??= [0, 0, 0, 0, 0])
  const prior = results[d]
  const stamp = m.timed ? clamp(Math.round(m.time * 100), 100, 1e9) : -1
  const record = stamp > 0 && (prior < 1 || stamp < prior)
  if (record || prior === 0) results[d] = stamp
  const rank = score(d, results[d]),
    gained = rank - score(d, prior)
  let summary = m.timed ? medals[score(d, stamp)] + ' · ' + (stamp / 100).toFixed(1) + 's' : 'Delivered'
  if (gained > 0) {
    const bonus = gained * 20 + (!prior ? 20 : 0)
    const xp = Math.min(100000000 - f.xp, gained * 15 + (!prior ? 15 : 0))
    const stock = f.market.stock
    const amount = Math.min(gained, 999999 - stock[route.item])
    s.save.coins += bonus
    f.xp += xp
    stock[route.item] += amount
    summary +=
      ' · +$' +
      bonus +
      (xp ? ' · +' + xp + ' XP' : '') +
      (amount ? ' · +' + amount + ' ' + resources[route.item] : '')
  } else if (record) summary += ' · New best'
  else summary += ' · ' + route.reply
  s.mail = null
  s.pin = null
  s.nextField = 0
  s.roamTimer = Math.max(s.roamTimer || 0, 3)
  s.p.lift = 100
  say(s, summary, 'super', route.reply)
}

// Called after normal movement, in the same fixed steps and with the same
// controller as walking. No path playback, position snaps or clock deadlines.
export function mailTick(s, dt, k = {}) {
  const m = s.mail
  if (!m || dt <= 0) return
  const p = s.p,
    g = m.gates[m.index]
  if (s.car || s.hero !== 3 || s.underground || s.roamMode === 'fight') {
    s.mail = null
    s.pin = null
    s.nextField = 0
    say(s, 'Air route ended · Restart at the relay.')
    return
  }
  const riding = !!(k.jumpHeld ?? s.glide) && p.lift > 0
  if (!m.started && (p.speed > 0.01 || riding)) m.started = true
  if (m.started) m.time += dt
  m.flash = Math.max(0, m.flash - dt)
  m.manual = Math.max(0, m.manual - dt)
  if (Math.abs(k.turn || 0) > 0.02 || Math.abs(k.x || 0) > 0.32) m.manual = 0.65
  const phase = m.time * 1.21 + m.d * 1.75
  for (const ring of m.gates) ring.y = ring.base + 0.19 * Math.sin(phase + ring.index * 0.73)
  const q = (m.guide = guidance(p, g))
  const range = dist(p, g)
  m.closest = Math.min(range, m.closest)
  if (!m.recover && (q !== g || range > m.closest + 5)) {
    m.recover = true
    m.chain = 0
    p.lift = Math.max(p.lift, 64)
    say(s, 'Missed ring · Follow the gold stream.')
  }
  const heading = bearing(p, q),
    error = angle(heading - s.view)
  const headway = Math.cos(heading - p.yaw)
  m.wind = (0.82 + m.d * 0.19) * Math.sin(phase + 0.77 * m.index)
  m.tail = 1.8 + Math.min(3, m.chain) * 0.72 + Math.sin(phase * 0.46) * 0.65
  if (riding && p.y > 0.02) {
    // Bank into the next street only while pushing forward. Any look
    // or lateral input immediately takes control back from the slipstream.
    if (!m.manual && (k.z ?? (p.speed > 0.1 ? -1 : 0)) < -0.23) {
      s.view = angle(s.view + clamp(error * 6.2, -4.03, 4.03) * dt)
    }
    // Replace the lift already applied by the normal glider step with
    // the local air pressure. Returning to earth is always a button release.
    const vy = clamp((q.y - 0.72 - p.y) * 3.15, -2.75, 5.3)
    p.y = Math.max(0, p.y + (vy - p.vy) * dt)
    p.vy = vy
    if (p.speed > 0.1) {
      const push = m.tail * clamp(headway, 0, 1),
        cross = m.wind * clamp(range / 9, 0, 1)
      streetMove(
        p,
        p.x + (Math.sin(heading) * push + Math.cos(heading) * cross) * dt,
        p.z + (Math.sin(heading) * cross - Math.cos(heading) * push) * dt,
      )
    }
  }
  if (p.y < 0.13) {
    m.chain = 0
    // A depleted glider must not get stuck in the ground recharge cycle
    // when a touch player keeps the Fly button held.
    if (p.lift < 4) {
      p.lift = 72
      say(s, 'Street draft · Lift restored.', 'momo')
    } else if (!riding) p.lift = Math.min(100, p.lift + dt * 40)
  }
  // Test the aperture in the hoop's own plane. A radial distance alone
  // credits a gate before Momo actually reaches it. Either direction counts.
  const dx = p.x - g.x,
    dz = p.z - g.z
  const depth = dx * Math.sin(g.yaw) - dz * Math.cos(g.yaw)
  const across = dx * Math.cos(g.yaw) + dz * Math.sin(g.yaw)
  if (q !== g || p.y < 0.85 || Math.abs(depth) > 0.46 || Math.hypot(across, p.y + 0.72 - g.y) > 1.94) return
  m.index++
  m.flash = 0.46
  m.chain++
  m.recover = false
  m.closest = Infinity
  p.lift = Math.min(100, p.lift + 68)
  if (g.letter) m.letters++
  if (g.finish) return deliver(s, m)
  m.guide = m.gates[m.index]
  s.pin = m.guide
  s.nextField = 0
  if (g.letter) {
    const route = routes[m.d]
    const line =
      s.save.frequency.tapes[m.d] && g.letter === 1
        ? 'The tape and the letter carry the same seal.'
        : m.timed && m.time > m.par
          ? 'The post stays open. Bring it home.'
          : route.inAir[g.letter - 1]
    say(s, line, 'pickup', line === route.inAir[g.letter - 1] ? line : '')
  } else say(s, '', 'gate')
}
