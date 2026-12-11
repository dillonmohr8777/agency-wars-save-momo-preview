import { CELL } from '../src/city.js'
import { start, tick, tile, settle, fresh, isBattle } from '../src/game.js'
import { story, gigs } from '../src/story.js'
import { angle, bearing, dist, clamp, power } from '../src/city.js'
function path(s) {
  const cell = (p) => [Math.round(p.x / CELL), Math.round(p.z / CELL)]
  const [x, z] = cell(s.p)
  const queue = [[[x, z]]],
    seen = new Set()
  for (const route of queue) {
    const [i, j] = route.at(-1)
    if (seen.has(i + ',' + j)) continue
    seen.add(i + ',' + j)
    if (j * CELL === s.target.z && i * CELL === s.target.x)
      return route.map(([x, z]) => ({ x: x * CELL, z: z * CELL }))
    for (const [a, b] of [
      [i + 1, j],
      [i, j + 1],
      [i - 1, j],
      [i, j - 1],
    ])
      if (!s.walls[b][a]) queue.push([...route, [a, b]])
  }
  throw Error('Blocked')
}
export function input(s, m, dt) {
  const { k, p, foes } = s
  if (k === 'P') {
    let q = s.puzzle,
      i = q.board.findIndex((v, j) => v !== q.goal[j])
    if (m.wait <= 0) {
      tile(s, i)
      m.wait = 1 - dt * 0.5
    }
    m.wait -= dt
    return {}
  }
  if (k === 'J') {
    const n = s.notes[s.note]
    return n && !n.done && n.at <= s.music ? { lane: n.lane } : {}
  }
  let target = s.target,
    run = false
  if (s.car) {
    const d = dist(p, target),
      rel = angle(bearing(p, target) - p.yaw)
    const speed = Math.abs(rel) > 0.34 ? 0 : clamp((d - 4) * 0.65, 3.1, 20)
    const x = clamp(rel * 5, -1, 1),
      z = -clamp(speed / 24, 0, 1)
    return { x, z, guard: Math.abs(rel) > 0.48 && p.speed > 9 }
  }
  let hit = false,
    heavy = false,
    special = false,
    guard = false
  if (s.walls) {
    if (s.idx !== m.old) {
      m.old = s.idx
      m.path = path(s)
    }
    while (m.path.length > 1 && dist(p, m.path[0]) < 0.38) m.path.shift()
    target = m.path[0]
    hit = dist(p, s.target) < 3 || s.drones.some((q) => q.disabled <= 0 && dist(q, p) < 5)
  } else if (isBattle(k)) {
    const f = foes.filter((f) => f.hp > 0).sort((a, b) => dist(p, a) - dist(p, b))
    target = f[0] || s.target || s.zoneCenter
    if (p.health < 56 && s.pickup) target = s.pickup
    const near = dist(p, target) < 2.4
    guard = f.some((q) => q.wind > 0 && q.wind < 0.4 && dist(q, p) < q.radius)
    heavy = near && !guard
    special = f.length > 1 && near && p.hype === 100
  }
  const d = dist(p, target)
  const v = d > (isBattle(k) ? 1.3 : 0.22) ? 1 : 0
  return {
    x: Math.sin(bearing(p, target)) * v,
    z: -Math.cos(bearing(p, target)) * v,
    hit,
    heavy,
    special,
    guard,
    run,
  }
}
export function play(s, dt = 1 / 60) {
  const memory = { wait: 1 }
  while (!s.result && s.t < 720) {
    const k = input(s, memory, dt)
    tick(s, dt, k)
    if (s.checkpoint) {
      ;(s.side || s.save).mark = s.checkpoint
      s.checkpoint = null
    }
    s.events.length = 0
  }
  if (!s.result) throw new Error('Stuck ' + JSON.stringify([s.job.id, s.step, s.idx, s.k, s.p, s.target]))
  settle(s)
  return s
}
export function replay() {
  const save = fresh(),
    stages = [],
    fails = []
  for (let item of [null, ...gigs]) {
    const side = item ? { index: gigs.indexOf(item), step: 0, clock: 0, tries: 0 } : null
    while (side ? side.step < item.steps.length : save.mission < story.length) {
      const s = play(start(save, side))
      if (s.result !== 'won') {
        fails.push([s.job.id, s.step, s.idx, s.result, Math.round(s.t)])
        if ((side || save).tries > 5) throw new Error('Retry loop ' + JSON.stringify(fails.slice(-6)))
      }
      stages.push([s.job.id, s.step, s.k, s.t, s.result])
    }
  }
  return { save, stages, fails }
}
if (import.meta.url === new URL(process.argv[1], 'file://').href) {
  const { save, stages, fails } = replay()
  const summary = (arr) =>
    Object.fromEntries(
      Object.entries(Object.groupBy(arr, (a) => a[2])).map(([k, g]) => [
        k,
        [g.length, Math.round(g.reduce((n, a) => n + a[3], 0) / 60)],
      ]),
    )
  console.log(
    JSON.stringify(
      {
        storyMinutes: Math.round(stages.filter((a) => a[0] < 100).reduce((t, a) => t + a[3], 0) / 60),
        fullMinutes: Math.round(save.time / 60),
        main: summary(stages.filter((a) => a[0] < 100)),
        extra: summary(stages.filter((a) => a[0] >= 100)),
        failures: fails.length,
        retries: fails.slice(0, 5),
        missions: save.mission,
        cards: save.cards.length,
        gigs: Object.keys(save.scores).length,
      },
      null,
      2,
    ),
  )
}
