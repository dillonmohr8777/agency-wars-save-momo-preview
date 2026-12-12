// Fight Night's score strip also supplies the timing cues in story and street fights.
// The simulation, not a UI timer, owns parry, combo and special availability.
import { founders } from './story.js'

const $ = (id) => document.getElementById(id)
const show = (node, on) => {
  if (node.hidden === on) node.hidden = !on
}
const write = (id, value) => {
  const node = $(id)
  if (node.textContent !== value) node.textContent = value
}
const fraction = (n) => Math.max(0, Math.min(n, 1))
const numbers = new Intl.NumberFormat('en-US')
const two = (n) => String(n).padStart(2, '0')

function createStrip() {
  const layer = document.createElement('div')
  layer.id = 'fight-strip'
  layer.innerHTML = `
    <div id="duel">
      <div class="corner home-side">
        <div class="nameplate"><strong id="duel-hero"></strong><span id="duel-health"></span></div>
        <div class="fight-bar" id="hero-bar" role="meter" aria-label="Player health" aria-valuemin="0" aria-valuemax="100">
          <i></i><b></b>
        </div>
        <div class="fight-power">
          <div class="fight-bar" id="charge-bar" role="meter" aria-label="Hype" aria-valuemin="0" aria-valuemax="100"><b></b></div>
          <span id="duel-hype"></span>
        </div>
      </div>
      <div class="bout-clock">
        <span id="duel-round"></span>
        <strong id="duel-clock" role="timer"></strong>
      </div>
      <div class="corner away-side">
        <div class="nameplate"><strong id="duel-rival"></strong><span id="duel-strength"></span></div>
        <div class="fight-bar" id="rival-bar" role="meter" aria-label="Opponent health" aria-valuemin="0" aria-valuemax="100">
          <i></i><b></b>
        </div>
        <div class="tally"><span>Score <b id="duel-score"></b></span><span>Best <b id="duel-best"></b></span></div>
      </div>
    </div>
    <div id="fight-beat" hidden>
      <div id="fight-chain"><b id="hit-count"></b><span>Hits</span></div>
      <div id="move-call"></div>
      <div id="chain-track"><i></i></div>
      <div id="fight-link" hidden><span id="link-key"></span><span id="link-move"></span></div>
    </div>
    <div id="guard-cue" hidden><div><kbd id="guard-key"></kbd><span id="guard-text"></span></div><i></i></div>
    <div id="fight-banner" role="status" hidden><span id="banner-scene"></span><strong id="banner-line"></strong></div>
  `
  $('hud').appendChild(layer)
  return layer
}

function gauge(id, percent) {
  const bar = $(id)
  // Keep the last visible sliver of health and never promise a special at 99.9%.
  const value = percent <= 0 ? 0 : Math.max(1, Math.floor(100 * fraction(percent)))
  const hp = String(value)
  if (bar.getAttribute('aria-valuenow') !== hp) {
    bar.setAttribute('aria-valuenow', hp)
    bar.style.setProperty('--full', String(value / 100))
  }
  return hp + '%'
}

function scoreStrip(s, input, limit, layer) {
  const { arena, p, foes } = s
  const training = arena.mode === 'practice'
  const wave = arena.mode === 'survival'
  const label = training ? 'Practice' : (wave ? 'Wave ' : 'Round ') + two(arena.round)
  const time = Math.max(0, Math.ceil(arena.clock))
  const foe = p.lock?.hp > 0 ? p.lock : foes.find((f) => f.chief && f.hp > 0) || foes.find((f) => f.hp > 0)
  let hp = 0,
    total = 0,
    alive = 0
  for (const f of foes) {
    hp += Math.max(0, f.hp)
    total += f.max
    if (f.hp > 0) alive++
  }
  write('duel-round', label)
  write('duel-clock', training ? '∞' : String(time))
  $('duel-clock').classList.toggle('timed', !training && time <= 10)
  $('duel-clock').classList.toggle('endless', training)
  write('duel-hero', founders[s.hero])
  write('duel-rival', foe?.name || arena.rival || 'Rival')
  write('duel-health', gauge('hero-bar', p.health / limit))
  const power = gauge('charge-bar', p.hype / 100)
  const ready = input.touch ? 'Momo ready' : (input.pad ? 'RT' : 'F') + ' · Momo ready'
  write('duel-hype', p.hype >= 100 ? ready : 'Hype ' + power)
  const strength = gauge('rival-bar', hp / Math.max(1, total))
  write('duel-strength', foes.length > 1 ? alive + ' left' : strength)
  write('duel-score', numbers.format(arena.score))
  write('duel-best', numbers.format(arena.best))

  if (layer.dataset.phase !== arena.phase) layer.dataset.phase = arena.phase
  const intro = arena.phase === 'intro'
  const ending = arena.phase === 'outro'
  show($('fight-banner'), intro || ending)
  if (intro || ending) {
    write('banner-scene', intro ? arena.title : label + ' · ' + numbers.format(arena.score) + ' pts')
    write(
      'banner-line',
      intro ? label : arena.won ? (wave ? 'Wave clear' : 'Round won') : arena.timeOut ? 'Time up' : 'Defeat',
    )
  }
}

// Follow the actual attack windows. Holding light is always viable, but the
// cue shows where to interrupt a string with a launcher, follow-up or counter.
function link(p, input, foes) {
  const line = $('fight-link')
  let next
  let heavy = false
  if (p.answer > 0) next = 'Reversal'
  else if (!p.special && p.strike?.landed !== false && p.hurt <= 0.11) {
    if (p.y > 0.16 || foes.some((f) => f.hp > 0 && f.y > 0.25 && Math.hypot(f.x - p.x, f.z - p.z) < 4)) {
      heavy = p.lastMove === 'Air link'
      next = heavy ? 'Meteor' : 'Air link'
    } else if (p.string > 0 && p.step > 0) {
      heavy = p.step === 2
      next = p.step === 1 ? 'Cross' : heavy ? 'Launch' : 'Roundhouse'
    }
  }
  show(line, !!next)
  if (!next) return
  write(
    'link-key',
    input.touch ? (heavy ? 'Heavy' : 'Light') : input.pad ? (heavy ? 'Y' : 'X') : heavy ? 'K' : 'J',
  )
  write('link-move', next)
}

function readFight(s, input) {
  const { p, foes } = s
  const contact = p.combo > 1 && p.chain > 0
  const perfect = p.parryFlash > 0
  const attack = p.strike?.move === 'Nova' ? 'Momo overdrive' : p.moveClock > 0 && p.lastMove
  const airborne = p.y > 0.35 && p.strike
  const move = perfect ? 'Perfect parry' : attack || (airborne ? 'Air strike' : '')
  const beat = $('fight-beat')
  show(beat, !!(contact || move))
  if (contact || move) {
    show($('fight-chain'), contact)
    show($('chain-track'), contact)
    show($('move-call'), !!move)
    beat.classList.toggle('parried', perfect || move === 'Perfect parry')
    beat.classList.toggle('aerial', !!airborne)
    if (contact) {
      const count = String(p.combo)
      if ($('hit-count').textContent !== count) {
        write('hit-count', count)
        // Alternate names to restart the snap without forcing synchronous layout.
        beat.classList.toggle('odd-hit', p.combo % 2 === 1)
      }
      $('chain-track').style.setProperty('--full', String(fraction(p.chain / 1.65)))
    }
    if (move) write('move-call', move)
    link(p, input, foes)
  }

  let warning
  for (const f of foes) {
    if (f.hp <= 0 || !(f.wind > 0) || f.stun > 0 || f.beacon) continue
    if (f.attackKind !== 'rush' && Math.hypot(f.x - p.x, f.z - p.z) > (f.radius || 3) + 0.18) continue
    if (!warning || f.wind < warning.wind) warning = f
  }
  const cue = $('guard-cue')
  show(cue, !!warning && !perfect)
  if (warning && !perfect) {
    const sweep = warning.attackKind === 'sweep'
    const slip = warning.attackKind === 'rush' && p.cd <= 0
    const windowOpen = !sweep && !slip && warning.wind <= 0.2
    cue.classList.toggle('parry-now', windowOpen)
    cue.classList.toggle('low-sweep', sweep)
    cue.style.setProperty('--full', String(fraction(warning.wind / (warning.total || 1))))
    show($('guard-key'), !input.touch && !p.block)
    write(
      'guard-key',
      sweep ? (input.pad ? 'A' : 'Space') : slip ? (input.pad ? 'B' : 'X') : input.pad ? 'RB' : 'L',
    )
    write(
      'guard-text',
      p.block ? 'Blocking' : sweep ? 'Jump' : slip ? 'Dodge' : windowOpen ? 'Parry' : 'Block',
    )
  }
}

const fightPad = { jump: 0, dodge: 1, hit: 2, heavy: 3, guard: 5, special: 7 }
function highlight(input) {
  if (input.touch) return
  const held = Object.values(input.keys || {})
  for (const key of $('hint').children) {
    const action = key.dataset.bind
    const pressed =
      action === 'move'
        ? held.some((k) => k === 'up' || k === 'down' || k === 'left' || k === 'right') ||
          input.pads?.slice(16).some(Boolean)
        : held.includes(action) || input.pads?.[fightPad[action]]
    key.classList.toggle('held', !!pressed)
  }
}

export function fightHud(s, input, max) {
  const layer = $('fight-strip') || createStrip()
  $('hud').classList.toggle('charged', s.p.hype >= 100)
  highlight(input)
  if (s.arena) scoreStrip(s, input, max, layer)
  else if (layer.dataset.phase) delete layer.dataset.phase
  if (!s.arena || s.arena.phase === 'fight') readFight(s, input)
  else {
    show($('fight-beat'), false)
    show($('guard-cue'), false)
  }
}
