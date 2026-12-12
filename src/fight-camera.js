import { clamp, angle } from './city.js'

// Frame the real moving group, with a restrained push into the last exchange.
// The camera stays on one side of the action, including after a crossover.
export function fightCamera(s, camera, dt, still) {
  const a = s.arena,
    p = s.p,
    wide = camera.aspect > 1.06,
    end = a.phase === 'outro'
  const intro = a.phase === 'intro'
  const lift = Math.max(0, p.y || 0)
  const predicted = (actor) => (actor.y || 0) + Math.max(0, (actor.vy || 0) * 0.108)
  let x0 = p.x,
    x1 = p.x,
    z0 = p.z,
    z1 = p.z,
    crest = predicted(p)
  let top = crest + 1.95,
    floor = lift
  for (const f of s.foes) {
    if (!end && f.hp <= 0) continue
    x0 = Math.min(x0, f.x)
    x1 = Math.max(x1, f.x)
    z0 = Math.min(z0, f.z)
    z1 = Math.max(z1, f.z)
    crest = Math.max(crest, predicted(f))
    top = Math.max(top, predicted(f) + (f.chief ? 2.42 : 2.03))
    floor = Math.min(floor, f.y || 0)
  }
  const x = (x0 + x1) * 0.5,
    z = (z0 + z1) * 0.5
  const reach = Math.hypot(x1 - x0, z1 - z0)
  const zoom = still ? 0 : s.punchZoom || 0
  const c = (a.frame ??= { x, z, h: 0, d: 0, pan: 0, eye: 1.1 })
  const progress = clamp(a.count / 1.45, 0, 1)
  const close = end ? 1 - progress : 0
  const deck = a.preview
  const orbit = still ? 0 : intro ? Math.sin(progress * 1.67) * 0.27 : close * -0.31
  const panoramic = wide ? 1 : Math.max(1, 0.68 / camera.aspect)
  const left = clamp(x - s.origin.x, -9.6, 9.6)
  const span = clamp((x1 - x0) * 0.84 + (z1 - z0) * 0.24, 0, 20)
  const burst = p.strike?.move === 'Nova' ? Math.sin((Math.PI * p.strike.t) / p.strike.duration) : 0
  const anticipates = p.strike?.move === 'Uppercut' && !p.strike.resolved && p.lock
  if (anticipates) top = Math.max(top, 2.4 + (0.39 * p.strike.t) / (0.35 * p.strike.duration))
  if (burst) top = Math.max(top, 2.1 + 0.58 * burst)
  const eye = deck ? 1.2 : 0.53 * top + 0.41 * floor + 0.055
  const pan = deck ? -0.09 : orbit - left * 0.023
  const dist = deck
    ? wide
      ? 5.7
      : 7.9
    : (Math.max(4.06 + 0.39 * reach, ((span + 1.43) * 0.5) / ((wide ? 0.395 : 0.5) * camera.aspect)) +
        (z1 - z0) * 0.19 +
        0.58 * crest) *
        0.91 +
      Math.max(0, panoramic - 1) * 0.19
  const height = deck ? 1.46 : 1.55 + Math.min(5, reach * 0.113 + (z1 - z0) * 0.41) + 0.69 * crest
  const a1 = 1 - Math.exp(-dt * 9.5)
  const ease = !c.d || !dt || deck ? 1 : a1
  c.x += (x - c.x) * ease
  c.z += (z - c.z) * ease
  c.h += (height - c.h) * ease
  c.d += (dist - c.d) * ease
  c.eye += (eye - c.eye) * ease
  c.pan += angle(pan - c.pan) * ease
  const shake = still ? 0 : zoom * 0.046
  camera.fov = wide ? 43 : 55
  const halfWidth = (x1 - x0) * 0.5 + Math.abs(c.x - x) + 0.62
  const halfDepth = (z1 - z0) * 0.5 + Math.abs(c.z - z)
  const tangent = Math.tan((camera.fov * Math.PI) / 360)
  const safe =
    (halfWidth + halfDepth * Math.abs(Math.sin(c.pan))) / (camera.aspect * tangent * 0.88) + halfDepth
  const high = (Math.max(top - c.eye, c.eye - floor) + 0.11) / (tangent * (wide ? 0.686 : 0.64)) + halfDepth
  const pull = Math.max(
    3.62,
    deck ? 0 : Math.max(high, safe),
    c.d - (close * 0.53 + zoom * 0.22) + burst * 0.82,
  )
  camera.position.set(
    c.x + Math.sin(c.pan) * pull + shake * Math.sin(s.t * 193),
    c.h + shake * Math.sin(s.t * 116) - close * 0.54,
    c.z + Math.cos(c.pan) * pull,
  )
  camera.lookAt(c.x, c.eye, c.z)
  if (deck)
    camera.setViewOffset(
      innerWidth,
      innerHeight,
      wide ? -innerWidth * 0.21 : 0,
      wide ? 0 : innerHeight * 0.235,
      innerWidth,
      innerHeight,
    )
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}
