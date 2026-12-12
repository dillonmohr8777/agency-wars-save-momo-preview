import { angle, bearing, clamp, dist, random } from './city.js'

// These times, in seconds, drive hit detection, skeletal poses, swipes and audio.
// Each strike becomes active 35% of the way through the animation.
const moves = {
  Jab: [0.28, 13, 2.35, 0.29, 0.2, 0.36],
  Cross: [0.32, 17, 2.48, 0.38, 0.25, 0.47],
  Hook: [0.37, 21, 2.65, 0.52, 0.34, 0.55],
  Roundhouse: [0.53, 30, 2.93, 0.84, 0.49, 1.23],
  Breaker: [0.59, 32, 2.79, 0.82, 0.51, 0.87],
  Uppercut: [0.48, 24, 2.75, 0.8, 0.69, 0.28],
  SkyKick: [0.37, 25, 3.1, 0.75, 0.5, 0.27],
  Meteor: [0.54, 42, 3.12, 0.97, 0.73, 1.52],
  Rush: [0.38, 24, 3.6, 0.72, 0.4, 0.45],
  Counter: [0.43, 40, 3.85, 0.9, 0.63, 0.39],
  Nova: [0.92, 90, 6.6, 1, 1.09, 2.55],
}
const call = {
  Uppercut: 'Lift off',
  SkyKick: 'Air link',
  Meteor: 'Meteor drop',
  Counter: 'Reversal',
  Nova: 'Momo overdrive',
  Breaker: 'Guard break',
  Rush: 'Dash strike',
  Roundhouse: 'Roundhouse',
}
export const rings = ['The El', 'Pier Four', 'The Crown']
export const rivals = ['Brayden Hype', 'Paxton', 'Ledger Lou', 'The Loop', 'Deckard Slade', 'Preston Crowne']
export const fightTips = [
  'Chain two light hits into a heavy to launch. Tap light again to follow them up.',
  'Paxton guards quick hits. A heavy strike breaks guard.',
  'Jump clear of the low sweep. Hit heavy in the air to drop back in.',
  'Lean toward your target. A roundhouse catches both sides.',
  'A late guard reverses the rush. Answer with a light hit.',
  'Crowne takes a second wind at half health. Save Momo for the closing exchange.',
]
const cards = [[0], [1, 0], [2], [3, 3], [4, 1], [5]]
const arsenals = [
  ['jab', 'jab', 'rush'],
  ['feint', 'jab', 'sweep'],
  ['slam', 'sweep', 'slam'],
  ['rush', 'jab', 'feint'],
  ['feint', 'rush', 'sweep'],
  ['slam', 'rush', 'feint', 'sweep', 'rush'],
]
const tempo = {
  jab: [0.52, 2.23, 10],
  feint: [0.87, 2.59, 14],
  rush: [0.68, 2.44, 14],
  sweep: [0.76, 3.11, 16],
  slam: [0.94, 3.32, 22],
}
export const recordDefault = () => ({ step: 0, cleared: 0, chain: 0, high: 0, wins: 0, survival: 0 })
export function validRecord(v) {
  return (
    v === undefined ||
    !!(
      v &&
      Object.keys(recordDefault()).every(
        (key) => Number.isSafeInteger(v[key]) && v[key] >= 0 && v[key] <= 1e9,
      ) &&
      v.step < 6 &&
      v.cleared <= 63
    )
  )
}
export function beginFight(s, mode, round, hero, carry = null) {
  const survival = mode === 'survival',
    practice = mode === 'practice'
  const index = practice ? 0 : (round - 1) % 6
  const venue = practice ? 0 : survival ? (round - 1) % 3 : Math.floor(index / 2)
  const styles = practice
    ? [0]
    : survival
      ? Array.from({ length: Math.min(3, 1 + Math.floor(round / 3)) }, (_, i) => (round + i * 2 - 1) % 6)
      : cards[index]
  const record = (s.save.fights ??= recordDefault())
  const a = (s.arena = {
    mode,
    round,
    venue,
    title: rings[venue],
    rival: practice ? 'Sparring partner' : rivals[index],
    phase: 'intro',
    count: practice ? 0.79 : 1.48,
    won: false,
    clock: practice ? Infinity : survival ? 70 : 90,
    score: carry?.score || 0,
    best: record.high,
    chain: 0,
    parries: 0,
    air: 0,
    damage: 0,
    payout: 0,
    bonus: 0,
  })
  Object.assign(s, {
    roam: false,
    hero,
    k: 'B',
    roamMode: 'fight',
    night: venue !== 0,
    idx: 0,
    n: 1,
    zone: index % 5,
    job: { id: 0, name: 'Fight Night', district: 0, act: 0 },
    beat: { kind: 'B', title: a.rival, amount: 1 },
    boss: null,
    refill: 0,
    seed: round * 7919 + 113,
    rand: random(3 + round * 79),
    parked: [],
    eventsAt: [],
    heat: 0,
  })
  const { x, z } = s.origin
  const hp = 110 + s.stats[0] * 14
  Object.assign(s.p, {
    x: x - 1.47,
    z: z + 0.48,
    yaw: 1.29,
    health: carry?.health ?? hp,
    hype: carry?.hype ?? (practice ? 100 : 38),
  })
  s.foes = styles.map((style, i) => {
    const chief = style === 5
    const max = practice
      ? 270
      : survival
        ? 140 + 17 * Math.min(12, round)
        : chief
          ? 608
          : [234, 212, 358, 213, 311][style]
    const gap = i === 0 ? 0 : i === 1 ? 1.34 : -1.34
    return {
      x: x + 1.41 + i * 0.53,
      z: z - 0.37 + gap * 1.6,
      yaw: -1.36,
      id: i,
      style,
      name: practice ? a.rival : rivals[style],
      max,
      hp: max,
      chief,
      cd: 0.82 + i * 0.57,
      stun: 0,
      wind: 0,
      hit: 0,
      rest: 0,
      died: 0,
      y: 0,
      vy: 0,
      turn: i % 2 ? -1 : 1,
      pace: (2.1 + (style === 3 ? 0.82 : 0) + Math.min(0.82, 0.11 * round)) * (s.assisted ? 0.87 : 1),
    }
  })
  return s
}
export function startFrame(s, dt, k) {
  const { arena: a, p } = s
  if (!a) return false
  if (a.phase !== 'fight') {
    a.count = Math.max(0, a.count - dt)
    if (a.phase === 'outro') {
      if (p.strike) {
        p.strike.t = Math.min(p.duration, p.strike.t + dt * 0.35)
        p.attack = Math.max(0, p.duration - p.strike.t)
      }
      for (const f of s.foes) stepAir(s, f, dt * 0.67)
      if (!a.count) s.result = a.won ? 'won' : 'lost'
      return true
    }
    if (a.count > 0 && !k.confirm) return true
    a.phase = 'fight'
  }
  if (a.mode !== 'practice') a.clock = Math.max(0, a.clock - dt)
  else {
    if (p.health <= 15) {
      p.health = 110 + s.stats[0] * 14
      p.grace = 1
    }
    if (p.hype < 100 && !p.attack) p.hype = Math.min(100, p.hype + dt * 23)
    const f = s.foes[0]
    if (f.hp <= 0 && f.died < 0.33) {
      const respawn = { x: s.origin.x + (p.x <= s.origin.x ? 2 : -2), z: s.origin.z }
      Object.assign(f, respawn, {
        hp: f.max,
        cd: 1.4,
        wind: 0,
        y: 0,
        vy: 0,
        stun: 0,
        rest: 0,
        hit: 0,
        died: 0,
        slide: 0,
      })
      p.combo = 0
    }
  }
  return false
}
export function endFrame(s) {
  const { arena: a, p } = s
  if (!a || a.phase !== 'fight') return
  if (a.mode === 'practice') {
    s.result = null
    return
  }
  const won = s.foes.every((f) => !f.hp)
  if (!won && p.health > 0 && a.clock > 0) return
  a.phase = 'outro'
  a.count = 1.41
  a.won = won
  a.timeOut = a.clock <= 0 && !won
  s.result = null
  if (won) {
    a.bonus = Math.floor(a.clock) * 5 + Math.ceil(p.health) * 2 + 200 * a.round
    a.score += a.bonus
  }
}
// A retry never advances the campaign or pays the same purse twice.
export function awardFight(s) {
  const { arena: a, save } = s
  if (!a || a.paid || a.mode === 'practice' || a.phase !== 'outro') return
  a.paid = true
  const r = save.fights
  r.high = Math.max(r.high, Math.min(1e9, a.score))
  r.chain = Math.max(r.chain, a.chain)
  if (!a.won) return
  r.wins = Math.min(1e9, r.wins + 1)
  if (a.mode === 'ladder') {
    const bit = 1 << (a.round - 1)
    if (!(r.cleared & bit)) {
      r.cleared |= bit
      a.payout = 45 + 25 * a.round
    }
    r.step = Math.max(r.step, Math.min(5, a.round))
  } else if (a.round > r.survival) {
    r.survival = a.round
    a.payout = 35
  }
  save.coins += a.payout
  if (a.payout) save.rep += 20
}
function caption(p, name) {
  p.lastMove = name
  p.moveClock = 1.15
}
function impulse(s, move, origin, target, power, finish = false) {
  const yaw = bearing(origin, target)
  const lerp = origin === target ? 0 : 0.84
  const y = 1.03 + (target.y || 0)
  s.events.push({
    type: 'impact',
    move,
    power,
    finish,
    yaw,
    x: origin.x + (target.x - origin.x) * lerp,
    y,
    z: origin.z + (target.z - origin.z) * lerp,
    fromX: origin.x,
    fromZ: origin.z,
    fromY: 1.1 + (origin.y || 0),
  })
  s.freeze = Math.max(s.freeze || 0, finish ? 0.111 : 0.018 + 0.047 * power)
  s.punchZoom = Math.max(s.punchZoom || 0, power)
  s.impact = Math.max(s.impact, power * 0.2)
}
function stepAir(s, f, dt) {
  if (f.slide > 0) {
    const d = f.slide * (1 - Math.exp(-dt * 14))
    f.x = clamp(f.x + Math.sin(f.blast) * d, s.origin.x - 10, s.origin.x + 10)
    f.z = clamp(f.z - Math.cos(f.blast) * d, s.origin.z - 10, s.origin.z + 10)
    f.slide -= d
  }
  if (f.y > 0 || f.vy > 0) {
    f.vy -= dt * 19
    f.y = Math.max(0, (f.y || 0) + f.vy * dt)
    if (!f.y) {
      f.vy = 0
      f.hit = Math.max(f.hit, 0.085)
    }
  }
}
function chooseTarget(s, k) {
  const { p } = s
  let best,
    cost = Infinity
  const intent = Math.hypot(k.x || 0, k.z || 0) > 0.25
  const heading = s.view + Math.atan2(k.x || 0, -(k.z || 0))
  for (const f of s.foes)
    if (f.hp > 0) {
      const d = dist(p, f),
        offset = Math.abs(angle(bearing(p, f) - heading))
      const n = d + (intent ? Math.min(2.4, offset * 1.2) : f === p.lock ? -0.7 : 0) - (f.y > 0.16 ? 1.25 : 0)
      if (n < cost) {
        best = f
        cost = n
      }
    }
  return best
}
function startup(s, k, kind) {
  const { p } = s,
    target = chooseTarget(s, k)
  const heavy = kind === 'heavy',
    air = p.y > 0.16 || p.vy > 3
  const follow = target && target.y > 0.25 && dist(p, target) < 4
  const link = p.string > 0 ? p.step || 0 : 0
  const move =
    kind === 'special'
      ? 'Nova'
      : p.answer > 0
        ? 'Counter'
        : air || follow
          ? heavy
            ? 'Meteor'
            : 'SkyKick'
          : p.dashLink > 0
            ? 'Rush'
            : heavy
              ? link === 1 || link === 2
                ? 'Uppercut'
                : link === 3
                  ? 'Roundhouse'
                  : 'Breaker'
              : ['Jab', 'Cross', 'Hook', 'Roundhouse'][link % 4]
  const [duration, , radius] = moves[move]
  p.strike = { move, t: 0, duration, contact: 0.35, landed: false }
  p.attack = p.duration = duration
  p.special = move === 'Nova'
  p.heavy = heavy
  p.block = false
  p.guardLag = 0.09
  if (p.special) {
    p.hype = 0
    p.grace = 0.93
  }
  if (move === 'Counter') {
    p.grace = 0.52
    p.answer = 0
  }
  if (move === 'Rush') {
    p.dodge = 0
    p.dashLink = 0
  }
  if (target && dist(p, target) < radius + 1.03) {
    p.lock = target
    p.yaw = bearing(p, target)
    if (follow && move === 'SkyKick') p.vy = Math.max(p.vy, 5.85)
  }
  if (move === 'Meteor') {
    p.vy = follow ? Math.max(0, target.vy || 0) : -9.5
    p.grace = 0.21
  }
  s.events.push({ type: 'windup', move })
}
function resolve(s, atk) {
  const { p, arena } = s,
    { move } = atk
  atk.resolved = true
  const [, damage, radius, power, stun, push] = moves[move]
  const nova = move === 'Nova',
    sweep = nova || move === 'Roundhouse' || move === 'Meteor'
  const boost =
    (1 + s.stats[2] * 0.085) *
    (s.hero === 2 ? 1.13 : 1) *
    (s.frequency ? 1 + 0.08 * s.save.frequency.skills[2] : 1)
  const live = s.foes.filter((f) => f.hp > 0).sort((a, b) => dist(p, a) - dist(p, b))
  for (const f of live) {
    const d = dist(p, f),
      yaw = bearing(p, f)
    if (d > radius || (!sweep && Math.abs(angle(yaw - p.yaw)) > (move === 'Hook' ? 1.64 : 1.05))) continue
    if (atk.landed && !sweep && d > 1.95) continue
    const broken = move === 'Counter' || move === 'Breaker' || move === 'Uppercut' || sweep
    const block = f.guard && !broken
    const juggle = (f.y || 0) > 0.13
    const braced = !!f.brace && !nova && move !== 'Counter'
    const repeated = arena && f.previousMove === move && ['Breaker', 'SkyKick', 'Meteor'].includes(move)
    const dealt = Math.round(
      (block ? 4 : damage) * boost * (juggle ? 1.19 : 1) * (braced ? 0.34 : repeated ? 0.59 : 1),
    )
    f.previousMove = move
    f.hp = Math.max(0, f.hp - dealt)
    f.hit = block ? 0.08 : 0.22
    f.slide = block ? 0.14 : f.hp ? push : Math.max(1.46, push)
    f.blast = yaw
    if (!block) {
      if (!braced && (!f.chief || broken || f.stun > 0)) {
        f.brace = false
        f.stun = stun * (f.chief ? 0.68 : 1)
        f.wind = 0
        f.rest = 0
        f.guard = false
        if (move === 'Uppercut' || (nova && !f.chief)) {
          f.vy = f.chief ? 5.1 : 7.45
          f.y = 0.01
        }
        if (move === 'SkyKick') {
          f.vy = 3.12
          f.y = Math.max(0.42, f.y || 0)
        }
        if (move === 'Meteor') {
          f.vy = -15
          f.stun = 0.9
        }
      } else {
        f.stun = Math.min(f.stun, 0.07)
        f.slide = 0
      }
      if (move === 'Meteor') p.vy = -14
      if (arena && arena.mode !== 'practice' && f.hp > 0) {
        // Rivals break extended strings with a visible, committed response.
        // A parry, well timed dodge, or team special reverses the momentum.
        f.pressure = (f.pressure || 0) + (broken ? 2 : 1)
        const limit = f.chief ? 4 : f.style === 2 ? 5 : arena.round === 1 ? 8 : 6
        if (f.pressure >= limit && !f.brace && !nova && move !== 'Counter') {
          f.pressure = 0
          f.readyBreak = true
        }
      }
      p.combo += 1
      p.chain = 1.65
      if (!nova) p.hype = clamp(p.hype + (s.hero === 0 ? 14 : 11) + s.stats[2] + (juggle ? 7 : 0), 0, 100)
      if (!arena || arena.mode !== 'practice') s.save.bestCombo = Math.max(s.save.bestCombo, p.combo)
      if (arena) {
        arena.score += Math.round(dealt * (1 + Math.min(20, p.combo) * 0.095)) + (juggle ? 70 : 0)
        arena.chain = Math.max(arena.chain, p.combo)
        if (juggle) arena.air++
      }
    }
    if (!f.hp) {
      f.died = 1.1
      f.wind = 0
      f.guard = false
      s.kos++
      if (!arena || arena.mode !== 'practice') s.save.kos++
      if (s.roam) s.save.coins += 8
    }
    const finish = !f.hp && s.foes.every((r) => r.hp <= 0)
    impulse(s, block ? 'Parry' : move, p, f, block ? 0.28 : power, finish)
    if (!f.hp) impulse(s, 'KO', p, f, 0.94, finish)
    caption(p, block ? 'Blocked' : call[move] || move)
    atk.landed = true
  }
  if (atk.landed) {
    p.step = ['Jab', 'Cross', 'Hook'].includes(move) ? ['Jab', 'Cross', 'Hook'].indexOf(move) + 1 : 0
    p.string = 0.82
  } else {
    p.step = 0
    p.string = 0
  }
}
function player(s, dt, k) {
  const { p } = s
  for (const key of ['guardLag', 'string', 'moveClock', 'answer', 'dashLink', 'parryFlash', 'queuedTime'])
    p[key] = Math.max(0, (p[key] || 0) - dt)
  if (!p.chain) p.combo = 0
  if (k.block && p.strike && p.strike.resolved && !p.special) {
    p.strike = null
    p.attack = 0
    p.block = true
    p.parry = 0.18
    p.queuedTime = 0
  }
  if (k.dodge && p.dodge > 0.27) {
    if (!p.special || p.attack <= 0) {
      p.strike = null
      p.attack = 0
    }
    p.dashLink = 0.53
  }
  if (p.strike) {
    const a = p.strike
    a.t = Math.min(a.t + dt, a.duration)
    if (!a.resolved && a.move === 'Meteor' && p.lock?.y > 0.05) {
      p.y += (Math.max(0, p.lock.y - 0.1) - p.y) * Math.min(1, dt * 19)
      p.vy = p.lock.vy
    }
    if (!a.resolved && a.t < a.duration * a.contact && p.lock?.hp > 0) {
      const d = dist(p, p.lock)
      const approach = Math.max(
        0,
        Math.min(d - (a.move === 'Roundhouse' ? 1.12 : 0.98), dt * (a.move === 'Rush' ? 13 : 6.8)),
      )
      const yaw = bearing(p, p.lock)
      p.x = clamp(p.x + Math.sin(yaw) * approach, s.origin.x - 10, s.origin.x + 10)
      p.z = clamp(p.z - Math.cos(yaw) * approach, s.origin.z - 10, s.origin.z + 10)
    }
    if (!a.resolved && a.t >= a.duration * a.contact) resolve(s, a)
    if (a.t >= a.duration) {
      p.strike = null
      p.attack = 0
      p.special = false
    }
  }
  const request = k.special && p.hype >= 100 ? 'special' : k.heavy ? 'heavy' : k.hit ? 'hit' : null
  if (request && (request !== p.heldAttack || k.pressedAttack)) {
    p.queued = request
    p.queuedTime = 0.23
  }
  p.heldAttack = request
  const intent = p.queuedTime > 0 ? p.queued : request
  const canChain = p.strike?.landed && !p.special && p.strike.t >= p.strike.duration * (p.heavy ? 0.72 : 0.68)
  if (!intent || p.hurt > 0.11 || p.dodge > 0.19 || (p.strike && !canChain) || p.block) return
  if (intent === 'special' && p.hype < 100) return
  p.queuedTime = 0
  startup(s, k, intent)
}
function respond(s, f, hit) {
  const { p } = s,
    kind = f.attackKind
  if (f.beacon && dist(f, s.zoneCenter) < 3.6) {
    s.node -= s.assisted ? 3 : 6
    s.events.push({ type: 'hurt', text: 'Signal down', x: f.x, z: f.z })
    if (s.node <= 0) s.result = 'The beacon went dark. Fight close to the blue ring.'
    return
  }
  if (dist(p, f) > f.radius + 0.06) return
  if (p.dodge > 0 || p.y > (kind === 'sweep' ? 0.35 : kind === 'slam' ? 0.82 : 1.23)) {
    if (p.dodge > 0.14) {
      p.answer = 0.67
      p.grace = Math.max(p.grace, 0.19)
      p.hype = Math.min(100, p.hype + 14)
      caption(p, 'Perfect slip')
      impulse(s, 'Slip', f, p, 0.54)
    }
    return
  }
  if (p.grace > 0) return
  if (p.block && p.parry > 0) {
    f.stun = 1.31
    f.brace = false
    f.readyBreak = false
    f.pressure = 0
    p.answer = 0.85
    p.parryFlash = 0.38
    p.grace = 0.28
    p.hype = Math.min(100, p.hype + 26)
    if (s.arena) {
      s.arena.score += 95
      s.arena.parries++
    }
    caption(p, 'Perfect parry')
    impulse(s, 'Parry', f, p, 0.93)
    return
  }
  const scale = s.arena
    ? s.arena.mode === 'practice'
      ? 0.5
      : 1 + Math.min(0.4, (s.arena.round - 1) * 0.06)
    : 1
  hit(s, tempo[kind][2] * scale, f)
  if (!p.block && !p.special) {
    p.strike = null
    p.attack = 0
    p.step = 0
    p.chain = 0
    p.queuedTime = 0
    const heading = bearing(f, p)
    p.x = clamp(p.x + Math.sin(heading) * 0.28, s.origin.x - 10, s.origin.x + 10)
    p.z = clamp(p.z - Math.cos(heading) * 0.28, s.origin.z - 10, s.origin.z + 10)
  }
  impulse(s, p.block ? 'Parry' : 'Hurt', f, p, p.block ? 0.23 : kind === 'slam' ? 0.93 : 0.53)
}
export function exchange(s, dt, k, hit) {
  player(s, dt, k)
  const { foes, p, origin } = s
  const alive = foes.filter((f) => f.hp > 0)
  let busy = alive.filter((f) => f.wind > 0).length
  for (const f of foes) {
    stepAir(s, f, dt)
    if (f.hp <= 0) {
      f.died -= dt
      continue
    }
    f.hit = Math.max(0, f.hit - dt)
    f.stun -= dt
    f.cd -= dt
    f.rest -= dt
    f.moving = false
    f.guard = false
    if (f.readyBreak && !(f.y > 0.07) && f.stun < 0.3) {
      f.readyBreak = false
      f.brace = true
      f.stun = 0
      f.cd = 0
      f.rest = 0
      f.attackKind = f.style === 2 ? 'slam' : f.style === 1 ? 'sweep' : 'rush'
      f.yaw = bearing(f, p)
      f.wind = f.total = (f.chief ? 0.47 : f.style === 2 ? 0.83 : 0.65) + (s.assisted ? 0.26 : 0)
      f.radius = tempo[f.attackKind][1]
      f.beacon = false
    }
    if (f.stun > 0 || f.y > 0.07) continue
    if (f.chief && f.hp <= 0.5 * f.max && !f.enraged) {
      f.enraged = true
      f.pace *= 1.24
      f.cd = 0
      s.events.push({ type: 'wave', text: 'Second wind', x: f.x, z: f.z })
    }
    const defend = s.k === 'H' && f.id % 2 === 1 && dist(p, f) > 3.4
    const target = defend ? s.zoneCenter : p,
      d = dist(f, target)
    if (f.wind > 0) {
      f.wind -= dt
      if (f.attackKind === 'rush' && f.wind < f.total * 0.34 && d > 1.35) {
        f.x = clamp(f.x + Math.sin(f.yaw) * dt * 8, origin.x - 10, origin.x + 10)
        f.z = clamp(f.z - Math.cos(f.yaw) * dt * 8, origin.z - 10, origin.z + 10)
      }
      if (f.wind <= 0) {
        f.rest = ['sweep', 'slam'].includes(f.attackKind) ? 0.78 : 0.55
        f.cd = f.chief ? 0.96 : s.arena ? 1.41 : 1.98
        respond(s, f, hit)
        f.brace = false
      }
      continue
    }
    if (f.rest > 0) continue
    f.yaw = bearing(f, target)
    const chain = arsenals[f.style]
    const kind = chain[(f.steps || 0) % chain.length]
    const [warning, radius] = tempo[kind]
    if (
      d < (kind === 'rush' ? 4.45 : radius - 0.26) &&
      f.cd <= 0 &&
      busy < (s.arena && s.arena.round < 3 ? 1 : 2)
    ) {
      f.steps = (f.steps || 0) + 1
      f.attackKind = kind
      f.radius = radius
      f.wind = f.total = warning * (f.enraged ? 0.81 : 1) + (s.assisted ? 0.29 : 0)
      f.beacon = defend
      busy++
      continue
    }
    f.guard = (f.style === 1 || f.style === 4 || f.chief) && d < 3.5 && f.cd > 0.08 && !defend
    const speed = d > 1.41 ? f.pace : d < 1.05 ? -1.6 : 0
    const flank = !defend && d > 1.9 && d < 5 && (f.id || f.style === 3) ? 0.77 * f.turn : 0
    const a = Math.sin(f.yaw),
      b = -Math.cos(f.yaw)
    let vx = speed * a + b * flank,
      vz = speed * b - a * flank
    for (const m of alive)
      if (m !== f && dist(m, f) < 1.21) {
        vx += (f.x - m.x) * 3.7
        vz += (f.z - m.z) * 3.7
      }
    f.x = clamp(f.x + vx * dt, origin.x - 10, origin.x + 10)
    f.z = clamp(f.z + vz * dt, origin.z - 10, origin.z + 10)
    f.moving = Math.abs(speed) > 0.2
  }
  return alive
}
