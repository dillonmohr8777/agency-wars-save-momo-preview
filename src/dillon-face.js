// Only the rebuilt founder has these three hand-fitted targets. The neutral
// pose is fully usable without this helper, including on the title poster.
const combat = new Set([
  'Fight_Idle',
  'Block',
  'Punch',
  'Heavy',
  'Hype',
  'Dodge',
  'Parry',
  'Slip',
  'Jab',
  'Cross',
  'Hook',
  'Roundhouse',
  'Breaker',
  'Uppercut',
  'SkyKick',
  'Meteor',
  'Rush',
  'Counter',
  'Nova',
])
const intervals = [3.32, 4.19, 2.56, 4.4, 3.09, 5.37]
const clamp = (v) => Math.max(0, Math.min(1, v))

export function dillonFace(body) {
  const parts = []
  body.traverse((part) => {
    const d = part.morphTargetDictionary
    if (!part.isMesh || !d || d.Smile == null || d.Focus == null || d.Blink == null) return
    parts.push({ w: part.morphTargetInfluences, smile: d.Smile, focus: d.Focus, blink: d.Blink })
  })
  if (!parts.length) return null

  let age = 0,
    seed = 0,
    wait = 2.69,
    smile = 0,
    focus = 0
  return (motion, dt, still = false, context = 'world') => {
    const delta = still ? 0 : Math.max(0, Math.min(0.1, dt || 0))
    age += delta
    wait -= delta
    if (wait < -0.194) wait = intervals[seed++ % intervals.length]
    // Closure is faster than reopening, and the lid stays closed for one beat.
    const phase = -wait
    const blink = still ? 0 : clamp(phase / 0.055) * clamp((0.194 - phase) / 0.106)
    const hurt = context === 'hurt' || context === 'dazed' || motion === 'Hit' || motion === 'KO'
    const fighting = hurt || context === 'fight' || combat.has(motion)
    const greeting = context === 'victory' || motion === 'Greet'
    const talking = context === 'dialogue' || motion === 'Present'
    const pulse = still ? 0 : Math.sin(age * 1.38)
    let target = 0
    if (greeting) target = 0.91 + pulse * 0.05
    else if (talking) target = 0.32 + (still ? 0 : 0.089 * Math.sin(age * 8.1) + 0.046 * Math.sin(age * 13.7))
    else if (context === 'viewer') target = 0.13 + pulse * 0.032
    const tension = hurt
      ? 1
      : fighting
        ? motion === 'Fight_Idle'
          ? 0.61
          : 0.93
        : motion === 'Run'
          ? 0.32
          : 0
    // Do not carry a smile over the first frame of a fight.
    if (fighting) smile = 0
    else smile += (target - smile) * (still ? 1 : 1 - Math.exp(-delta * 9))
    focus += (tension - focus) * (still ? 1 : 1 - Math.exp(-delta * 15))
    const squeeze = Math.max(blink, hurt ? 0.45 : 0) * (1 - 0.145 * focus)
    for (const p of parts) {
      p.w[p.smile] = smile
      p.w[p.focus] = focus
      p.w[p.blink] = squeeze
    }
  }
}
