// Last-mile couriers. Positions, parcels and challenges exist in the street
// simulation only. A slot remembers one signed receipt per courier.
import { S, EDGE, angle, clamp, districtOf, dist, nearby, streetMove } from './city.js'
import { bands, goods, grant, signal, standing } from './frequency.js'
import { marketNames } from './market.js'

export const riders = [
  {
    name: 'Rook',
    color: '#ffc65d',
    item: 2,
    side: 2,
    amount: 65,
    pitch: 'The press is out of cloth. Fetch the dry roll from the striped locker and bring it back to me.',
    choice: ['Restock the co-op', 'Sell the roll to Crownline'],
    reply: [
      'Ink on cloth. Even the rain can’t wash those names away.',
      'That roll made a beautiful billboard. The neighbors never got their papers.',
    ],
  },
  {
    name: 'Echo',
    color: '#77f3ec',
    item: 0,
    side: 0,
    amount: 78,
    pitch:
      'The wire snapped mid-song. Pick up the copper reel and run it to the drop box before the chorus ends.',
    choice: ['Patch the radio', 'Wire the print shop instead'],
    reply: [
      'Hear that bass? They saved the last verse for you.',
      'The presses hum all night now. The radio is still waiting for its chorus.',
    ],
  },
  {
    name: 'Prism',
    color: '#ff9786',
    item: 1,
    side: 1,
    amount: 95,
    pitch: 'Two cases of glass. One express slot. First to the flags picks who gets the shipment.',
    choice: ['Race for Crownline', 'Race for the radio crew'],
    reply: [
      'A clean win. Look for your reflection in the new studio window.',
      'A deal’s a deal. The radio crew gets the glass.',
    ],
  },
]
// Clear the border of the tree grates at 8.5 m without brushing the shop walls.
const walk = 9.68
const near = 3.65
const parcelReach = 2.8
const slot = (f, i) => f.runners?.[i] || 0

export function validRunners(x) {
  return (
    x === undefined ||
    (Array.isArray(x) &&
      x.length === 3 &&
      Array.from(x).every((n) => Number.isInteger(n) && n >= 0 && n <= 2))
  )
}

function face(q, x, z, dt) {
  q.turn = angle(Math.atan2(x - q.x, z - q.z) - q.yaw)
  q.yaw += q.turn * Math.min(1, dt * 10)
}
function lane(n) {
  return Math.abs(Math.abs(n - nearby(n)) - walk) < 0.001
}
function step(q, dest, speed, dt) {
  const length = dist(q, dest)
  if (length < 0.001) return true
  const t = Math.min(1, (dt * speed) / length)
  face(q, dest.x, dest.z, dt)
  streetMove(q, q.x + (dest.x - q.x) * t, q.z + (dest.z - q.z) * t)
  q.speed = speed
  return t >= 1
}

// A sidewalk corner is the intersection of two clear pedestrian lanes.
// Turn at these corners only, never cut through a block to chase a dispatch.
function corner(x, z, sx, sz) {
  return { x: clamp(nearby(x), 0, EDGE) + sx * walk, z: clamp(nearby(z), 0, EDGE) + sz * walk }
}
function spawn(p, d, returning = false) {
  const dx = nearby(p.x),
    dz = nearby(p.z)
  const axis = d === 2 ? 'x' : 'z'
  const v = axis === 'x' ? dx : dz
  const dir = v < S ? 1 : v >= EDGE ? -1 : returning && p[axis] < v ? 1 : -1
  const q = corner(dx, dz, d === 0 ? -1 : 1, 1)
  q[axis] = v + dir * (returning ? S + walk : [21, 52, 35][d])
  return {
    ...q,
    d,
    kind: 'runner',
    name: riders[d].name,
    color: riders[d].color,
    route: [],
    yaw: 0,
    turn: 0,
    speed: 0,
    panic: false,
    wait: returning ? 0 : 2 + d,
    dispatch: 0,
    zone: districtOf(q),
    cargo: riders[d].item,
  }
}

function dispatch(q, s, panic) {
  const f = s.save.frequency,
    m = f.market,
    clock = m.clock
  const order = m.arrival?.side === q.d ? m.arrival : null
  q.cargo = order?.item ?? riders[q.d].item
  const shift = Math.floor(clock / 60)
  let best = -Infinity,
    dest = null
  // At the edge of the map clamp each depot to the playable side of town.
  for (const dx of [-1, 0, 1])
    for (const dz of [-1, 0, 1]) {
      const n = q.dispatch + shift + q.d
      const point = corner(s.p.x + S * dx, s.p.z + S * dz, (n + dz) % 2 ? 1 : -1, (n + dx) % 2 ? -1 : 1)
      const zone = districtOf(point)
      const gap = dist(point, q),
        range = dist(point, s.p)
      if (gap < 12) continue
      const interest = (order?.to === zone ? 20 : 0) + (f.choices[zone] === q.d ? 5 : 0)
      const shortage = Math.max(0, 10 - m.supply[zone][q.cargo])
      const urgency =
        q.d === 0 ? shortage : q.d === 1 ? (f.power[zone] ? 1 : 9) : Math.max(0, 12 - m.supply[zone][q.cargo])
      const score = panic
        ? range - gap * 0.35
        : interest +
          urgency -
          Math.abs(gap - 65) * 0.09 -
          range * (q.dispatch % 2 ? 0.34 : 0.12) +
          5 * Math.sin(n * 5.12 + dx * 1.67 + dz * 3.08)
      if (score > best) {
        best = score
        dest = point
      }
    }
  if (!dest) return
  q.zone = districtOf(dest)
  q.stop = panic ? null : dest
  q.dispatch++
  const xFirst = lane(q.z) && (!lane(q.x) || q.dispatch % 2)
  const bend = xFirst ? { x: dest.x, z: q.z } : { x: q.x, z: dest.z }
  q.route = dist(q, bend) > 0.001 && dist(bend, dest) > 0.001 ? [bend, dest] : [dest]
  q.wait = 0
}

function patrol(s, q, dt) {
  const f = s.save.frequency,
    m = f.market
  const gap = dist(q, s.p)
  const panic = (gap < 34 && s.roamMode === 'fight') || (gap < 11 && s.car && Math.abs(s.p.speed) > 5)
  q.speed = 0
  if (panic !== q.panic) {
    q.panic = panic
    dispatch(q, s, panic)
  }
  if (!panic && !s.car && gap < 5.4) {
    face(q, s.p.x, s.p.z, dt)
    return
  }
  if (q.wait > 0) {
    q.wait -= dt
    return
  }
  if (!q.route.length) dispatch(q, s, panic)
  const priority = f.power[q.zone] || f.choices[q.zone] === q.d || m.rep[q.d] > 15
  const rush = (Math.floor(m.clock / 30) + q.d) % 3 === 0 || m.arrival?.side === q.d
  const speed = panic ? 5.85 : rush ? 3.92 : priority ? 2.86 : 1.76
  if (q.route.length && step(q, q.route[0], speed, dt)) {
    q.route.shift()
    if (!q.route.length) q.wait = panic ? 0 : priority ? 2.4 : 5.8
  }
}

// Choose a straight, legal lane usable by both contestants. Avoid standing
// fights and the map boundary rather than making the player cross a building.
function course(s, q) {
  const forward = { x: Math.sin(s.view), z: -Math.cos(s.view) }
  const axes = Math.abs(forward.z) >= Math.abs(forward.x) ? ['z', 'x'] : ['x', 'z']
  for (const axis of axes) {
    if (!lane(q[axis === 'x' ? 'z' : 'x'])) continue
    const preferred = forward[axis] > 0 ? 1 : -1
    for (const sign of [preferred, -preferred]) {
      for (const length of [67, 56, 43, 34]) {
        const end = { x: q.x, z: q.z }
        end[axis] += sign * length
        if (end[axis] < -walk || end[axis] > EDGE + walk) continue
        if (
          (s.eventsAt || []).some((e) => {
            const closest = { x: q.x, z: q.z }
            closest[axis] = clamp(e[axis], Math.min(q[axis], end[axis]), Math.max(q[axis], end[axis]))
            return dist(closest, e) < 11
          })
        )
          continue
        return { end, axis, sign, length }
      }
    }
  }
  return null
}

const button = (cmd, title, extra = '') =>
  '<button class="row" data-do="runner-' +
  cmd +
  '">' +
  title +
  (extra ? '<span>' + extra + '</span>' : '') +
  '</button>'
const leave = '<button class="back" data-do="air-leave">Back to street</button>'
const voice = (text) => '<p class="voice">' + text + '</p>'
const sub = (text) => '<div class="sub">' + text + '</div>'

export function runnerPanel(s, q) {
  const { d } = q,
    r = riders[d],
    f = s.save.frequency,
    done = slot(f, d)
  let content
  if (s.errand) {
    const obj = runnerObjective(s)
    content =
      '<p>You’re on ' +
      riders[s.errand.d].name +
      '’s route. Finish it first, or send the parcel back.</p>' +
      sub(obj.task + ' · ' + obj.count) +
      button('cancel', 'End current run', 'No payout')
  } else if (done) {
    const sponsor = done === 1 ? d : r.side
    content =
      voice(r.reply[done - 1]) +
      sub('Signed for ' + bands[sponsor]) +
      '<p class="tiny">Next stop · ' +
      marketNames[q.zone] +
      ' · ' +
      goods[q.cargo] +
      '</p>'
  } else {
    content =
      voice(r.pitch) +
      '<p class="tiny">' +
      (d === 2
        ? 'Hold Run. You start when you move or after three seconds.'
        : 'You have 75 seconds on foot. Follow the marker.') +
      ' Your side gains 6 standing. The other loses 3.</p>' +
      button('deliver', r.choice[0], '$' + r.amount) +
      button('divert', r.choice[1], '$' + (r.amount + 15))
  }
  return [bands[d] + '  /  Courier', r.name, content + leave, 'over air-talk']
}

// The courier's spoken line, or nothing while another job is running.
export function runnerLine(s, q) {
  if (s.errand) return null
  const done = slot(s.save.frequency, q.d)
  return done ? riders[q.d].reply[done - 1] : riders[q.d].pitch
}
export function nearRunner(s) {
  if (!s.runners || s.errand || s.mail || s.car || s.roamMode === 'fight' || s.p.y >= 1.9) return null
  let best = null,
    range = near
  for (const q of s.runners) {
    const gap = dist(q, s.p)
    if (!q.panic && gap < range) {
      range = gap
      best = q
    }
  }
  return best
}

function closeRun(s) {
  const q = s.runners[s.errand.d]
  q.route = []
  q.wait = 3
  q.speed = 0
  q.cargo = riders[q.d].item
  s.errand = null
  s.nextField = 0
}

export function runnerAction(s, q, cmd) {
  if (typeof cmd !== 'string') return 'No run selected'
  cmd = cmd.replace(/^runner-/, '')
  // The pause menu can return a parcel from anywhere, including mid-race.
  if (s.errand && cmd === 'cancel') {
    closeRun(s)
    return 'Run cancelled · No payout'
  }
  if (
    !q ||
    !s.runners?.includes(q) ||
    s.mail ||
    s.car ||
    s.roamMode === 'fight' ||
    q.panic ||
    dist(q, s.p) > near + 0.1 ||
    s.p.y >= 1.9
  )
    return 'Walk up to a courier first'
  if (s.errand) return 'Finish the current run first'
  const d = q.d,
    f = s.save.frequency
  if (slot(f, d)) return 'Already delivered'
  if (cmd !== 'deliver' && cmd !== 'divert') return 'No run selected'
  const route = course(s, q)
  if (!route) return 'The block is busy. Catch me at the next stop.'
  const { axis, length, sign, end } = route
  const pickup = { ...end, kind: 'locker', name: d === 0 ? 'Cloth locker' : 'Copper locker' }
  const target =
    d === 0
      ? { x: q.x, z: q.z, name: 'Rook', kind: 'runner' }
      : d === 1
        ? { x: q.x, z: q.z, name: 'Drop box', kind: 'locker' }
        : { ...end, name: 'Finish flags', kind: 'finish' }
  if (d === 1) target[axis] += sign * length * 0.33
  // On leaving the portrait, face along the actual course. Start the two
  // racers shoulder to shoulder, independent of the player's approach angle.
  s.view = s.p.yaw = axis === 'x' ? (sign * Math.PI) / 2 : sign < 0 ? 0 : Math.PI
  if (d === 2) {
    const across = axis === 'x' ? 'z' : 'x'
    const line = { x: q.x, z: q.z }
    line[across] += 0.95 * Math.sign(q[across] - nearby(q[across]))
    streetMove(s.p, line.x, line.z)
    s.p.speed = s.p.y = s.p.vy = 0
    q.yaw = Math.atan2(end.x - q.x, end.z - q.z)
  }
  s.errand = {
    d,
    choice: cmd === 'deliver' ? 1 : 2,
    axis,
    sign,
    pickup,
    target,
    carried: d === 2,
    remaining: d === 2 ? 32 : 75,
    ready: d === 2 ? 3 : 0,
    start: { x: s.p.x, z: s.p.z },
    previous: { x: s.p.x, z: s.p.z },
  }
  q.route = []
  q.stop = null
  q.speed = 0
  q.cargo = riders[d].item
  s.nextField = 0
  return d === 2 ? 'Run through the flags · Stay on foot' : 'Locker marked · Stay on foot'
}

export function runnerObjective(s) {
  const e = s.errand
  if (!e) return null
  let task,
    count = Math.ceil(e.remaining) + 's'
  if (e.d === 2) {
    task = 'Beat Prism to the flags'
    count =
      e.ready > 0
        ? 'Start in ' + Math.ceil(e.ready)
        : 'Prism · ' + Math.ceil(dist(s.runners[2], e.target)) + ' m'
  } else if (!e.carried) task = e.d === 0 ? 'Collect the cloth' : 'Collect the copper'
  else task = e.d === 0 ? 'Bring the cloth to Rook' : 'Wire the drop box'
  return { task, count, target: e.carried ? e.target : e.pickup }
}

function pay(s, e) {
  const f = s.save.frequency
  if (slot(f, e.d)) return
  const r = riders[e.d]
  const side = e.choice === 1 ? e.d : r.side
  const other = e.choice === 1 ? r.side : e.d
  const payout = r.amount + (e.choice === 2 ? 15 : 0)
  // The locker is extra stock. Do not debit the reserved freight, duplicate
  // the shift dispatcher’s transfers, or alter an in-progress market job.
  const zone = districtOf(e.target)
  const shelves = f.market.supply[zone]
  f.runners ??= [0, 0, 0]
  f.runners[e.d] = e.choice
  shelves[r.item] = Math.min(24, shelves[r.item] + 2)
  standing(f, side, 6)
  standing(f, other, -3)
  s.save.coins += payout
  grant(s, 40)
  signal(s, 'gate', r.name + ' · $' + payout + ' · ' + bands[side] + ' · +40 XP')
}

// Fraction of this frame at which each entrant crossed the same finish line.
function finishTime(before, after) {
  return after > 0 ? Infinity : before <= 0 ? 0 : before / (before - after)
}

function advance(s, dt) {
  const e = s.errand,
    q = s.runners[e.d],
    p = s.p
  const stop = (text) => {
    closeRun(s)
    signal(s, 'gate', text)
  }
  if (
    s.mail ||
    s.car ||
    s.glide ||
    s.roamMode === 'fight' ||
    dist(e.previous, p) > Math.max(1.55, dt * 16 + 0.1)
  )
    return stop('Run interrupted · Ask the courier to retry')
  e.remaining -= dt
  if (e.remaining <= 0) return stop('Time’s up · The courier will try again')
  q.speed = 0
  const gap = dist(p, e.target)
  if (e.d === 2) {
    if (dist(p, e.start) > 0.42) e.ready = 0
    if (e.ready > 0) {
      e.ready = Math.max(0, e.ready - dt)
      face(q, e.target.x, e.target.z, dt)
    } else {
      const rivalStart = dist(q, e.target),
        speed = s.save.lighter ? 4.24 : 5.84
      step(q, e.target, speed, dt)
      const across = e.axis === 'x' ? 'z' : 'x'
      const playerAt =
        Math.abs(p[across] - e.target[across]) > 2.35 || gap > 3.1
          ? Infinity
          : finishTime(
              (e.target[e.axis] - e.previous[e.axis]) * e.sign,
              (e.target[e.axis] - p[e.axis]) * e.sign,
            )
      const rivalAt = finishTime(rivalStart, rivalStart - speed * dt)
      if (rivalAt !== Infinity && rivalAt < playerAt) return stop('Prism got there first · Try again')
      if (playerAt !== Infinity) {
        pay(s, e)
        closeRun(s)
        return
      }
    }
  } else {
    face(q, p.x, p.z, dt)
    if (!e.carried && dist(p, e.pickup) <= parcelReach && p.y < 1.9) {
      e.carried = true
      s.nextField = 0
      signal(s, 'pickup', e.d === 0 ? 'Roll secured · Back to Rook' : 'Reel secured · Find the drop box')
    }
    if (e.carried && gap <= parcelReach && p.y < 1.9) {
      pay(s, e)
      closeRun(s)
      return
    }
  }
  e.previous.x = p.x
  e.previous.z = p.z
}

export function runnersTick(s, dt) {
  if (!s.frequency || s.underground) return
  s.runners ??= riders.map((_, d) => spawn(s.p, d))
  for (let i = 0; i < 3; i++) {
    if (s.errand?.d === i) continue
    let q = s.runners[i]
    if (dist(q, s.p) > 174) q = s.runners[i] = spawn(s.p, i, true)
    patrol(s, q, dt)
  }
  if (s.errand) advance(s, dt)
}
