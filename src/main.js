import { story, gigs, founders, modes, districts, acts, perks, talents } from './story.js'
import {
  start,
  tick,
  settle,
  isPuzzle,
  isMaze,
  isBattle,
  fresh,
  loadSave,
  saveSlotPrefix,
  buy,
  cost,
  context,
  tile,
} from './game.js'
import { Input } from './input.js'
import { Sound } from './sound.js'
import { hud, puzzle, el, resize, drawMap, clock, fmt, duration, jobID } from './hud.js'
const screen = el('screen'),
  sound = new Sound()
let mode = 'title',
  state,
  world,
  side = null,
  roaming = false,
  noticeTimer,
  plusTimer,
  page = 0,
  slot = 0,
  menuOrigin = 'title',
  point = 0,
  edge = {},
  version = 0
let storage = true,
  prev = performance.now(),
  wasPad = false
const input = new Input(onPress, () => {
  if (mode === 'play') pause()
  flush()
})
const slotKey = () => (slot ? saveSlotPrefix + '.' + slot : saveSlotPrefix)
function read(name) {
  try {
    return localStorage.getItem(name)
  } catch {
    storage = false
    return null
  }
}
function store(name, value) {
  try {
    localStorage.setItem(name, value)
    return true
  } catch {
    storage = false
    toast('Storage full · Progress is temporary')
    return false
  }
}
slot = Number(read(saveSlotPrefix + '.slot')) || 0
if (![0, 1, 2].includes(slot)) slot = 0
const saved = (i) => loadSave(read(i ? saveSlotPrefix + '.' + i : saveSlotPrefix))
let observed = read(slotKey())
let save = loadSave(observed) || fresh()
function adopt() {
  observed = read(slotKey())
  save = loadSave(observed) || fresh()
  menu()
}
function checkVersion() {
  if (read(slotKey()) === observed) return true
  if (mode !== 'conflict') {
    ++version
    panel(
      'conflict',
      'Another tab saved',
      'Progress changed',
      '<p>This slot has changed since you opened it. Load the latest checkpoint or download this tab’s progress first.</p>' +
        primary('adopt', 'Use latest save') +
        row('export', 'Download this tab', 'JSON'),
    )
  }
  return false
}
addEventListener('storage', (e) => {
  if (e.key === slotKey() || e.key === null) checkVersion()
})
const options = {
  music: true,
  high: false,
  still: matchMedia('(prefers-reduced-motion: reduce)').matches,
  small: innerWidth < 760,
  muted: false,
}
try {
  Object.assign(options, JSON.parse(read(saveSlotPrefix + '.options')) || {})
} catch {}
sound.muted = options.muted
function flush() {
  if (!checkVersion()) return
  if (side && side.step < 2 && state?.side === side) save.jobs[side.index] = side
  if (
    !observed &&
    !save.time &&
    !save.coins &&
    !save.mission &&
    !save.step &&
    mode !== 'play' &&
    !save.hero &&
    !save.ride &&
    !save.lighter
  )
    return
  const value = JSON.stringify(save)
  if (value === observed) return
  store(slotKey(), value)
  if (read(slotKey()) === value) observed = value
}
function toast(v, time = 2150) {
  clearTimeout(noticeTimer)
  el('notice').textContent = v
  noticeTimer = setTimeout(() => (el('notice').textContent = ''), time)
}
function plus(v) {
  clearTimeout(plusTimer)
  el('plus').textContent = v
  plusTimer = setTimeout(() => (el('plus').textContent = ''), 1500)
}
const icons = {
  go: 'M2 10h14l-6-6h5l8 8-8 8h-5l6-6H2z',
  flag: 'M3 2h3v20H3zm4 1h7v2h8v11h-8v-2H7z',
  car: 'M4 5h16l3 8v7h-4v-2H5v2H1v-7zm2 2-1 5h14l-1-5zM4 14v2h3v-2zm13 0v2h3v-2z',
  settings: 'M2 5h4V3h4v2h12v3H10v2H6V8H2zm0 11h12v-2h4v2h4v3h-4v2h-4v-2H2z',
  pause: 'M5 3h5v18H5zm9 0h5v18h-5z',
  sound: 'M1 9h5l6-5v16l-6-5H1zm13-2q6 5 0 10l-1-2q4-3 0-6zm3-4q10 9 0 18l-1-2q8-7 0-14z',
  mute: 'M1 9h5l6-5v16l-6-5H1zm13-1 2-1 3 3 3-3 2 1-3.5 4 3.5 4-2 1-3-3-3 3-2-1 3.5-4Z',
  bolt: 'M0 18 7 4h4L4 18zm7 0L14 4h4l-7 14zm7 0 7-14h4l-7 14z',
  back: 'M22 10H8l6-6H9l-8 8 8 8h5l-6-6h14z',
}
const icon = (n) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24"><path fill-rule="evenodd" d="' + icons[n] + '"/></svg>'
const btn = (cmd, body, cls = 'row', disabled = false) =>
  '<button data-do="' + cmd + '" class="' + cls + '" ' + (disabled ? 'disabled' : '') + '>' + body + '</button>'
const primary = (cmd, label) => btn(cmd, label + icon('go'), 'start')
const row = (cmd, label, suffix = '', disabled = false) =>
  btn(cmd, label + '<span>' + suffix + '</span>', 'row', disabled)
const back = (cmd = 'back', v = 'Back') => btn(cmd, icon('back') + v, 'back')
const option = (cmd, label, v) => btn(cmd, label + '<span>' + v + '</span>', 'option')
const line = (a, b) => '<div class="line"><span>' + a + '</span><b>' + b + '</b></div>'
const callout = (a, b) => '<div class="callout"><b>' + a + '</b><p>' + b + '</p></div>'
const wide = (content) => '<div class="grid">' + content + '</div>'
const tag = (v) => '<div class="tag">' + v + '</div>'
const sub = (v) => '<div class="sub">' + v + '</div>'
const currency = (n) => '$' + n.toLocaleString('en-US')
function buttons() {
  return [...screen.querySelectorAll('button:not(:disabled)')]
}
function select(n, focus = true) {
  const list = buttons()
  if (!list.length) return
  point = (n + list.length) % list.length
  list.forEach((b, i) => b.classList.toggle('selected', focus && i === point))
  if (focus) list[point].focus({ preventScroll: false })
}
function render(id, content, cls = 'still', focus = 0) {
  mode = id
  edge = {}
  input.clear()
  screen.hidden = false
  screen.className = cls
  screen.innerHTML = content
  el('hud').hidden = true
  el('activity').hidden = true
  select(focus, input.pad)
}
function panel(id, tagline, title, content, cls = 'still', big = false, pos = 0) {
  render(
    id,
    '<div class="panel' +
      (big ? ' wide' : '') +
      '">' +
      tag(tagline) +
      '<h2>' +
      title +
      '</h2>' +
      content +
      '</div>',
    cls,
    pos,
  )
}
const model = { index: 0, group: true, rotation: 0, active: false, pose: 'Idle', close: false, hover: 0 }
let preview,
  pendingPreview,
  displayTime = 0,
  lastDisplay = 0,
  fromGame = false
async function preparePreview() {
  if (preview || pendingPreview) return
  try {
    pendingPreview = true
    const { World } = await import('./world.js')
    if (!world) {
      world = new World(el('city'))
      world.size(options.small)
    }
    preview = await world.showcase()
  } catch (error) {
    console.warn(error.message)
    if (mode === 'viewer') toast('Check your connection and WebGL support to view Dillon.', 5000)
  } finally {
    pendingPreview = false
  }
}
const moves = ['Idle', 'Walk', 'Greet', 'Fight_Idle', 'Block', 'Punch', 'Present']
const moveNames = ['Idle', 'Walk', 'Wave', 'Stance', 'Guard', 'Jab', 'Present']
let drag = null
function viewer() {
  if (mode !== 'viewer') {
    fromGame = mode === 'play' || mode === 'pause'
    if (fromGame) flush()
    if (mode === 'conflict') return
    ++version
    model.pose = 'Idle'
    model.close = false
    model.rotation = 0
    model.group = true
    model.index = save.hero
    el('overlay').getContext('2d').clearRect(0, 0, innerWidth, innerHeight)
  }
  model.active = true
  drag = null
  const pose = moves.indexOf(model.pose)
  const full = ['Dillon Mohr', 'Mac Frederick', 'Sean Boyle']
  const choices = [1, 0, 2]
    .map((i) =>
      btn('focus-' + i, founders[i], 'cast-choice ' + (!model.group && model.index === i ? 'on' : '')),
    )
    .join('')
  render(
    'viewer',
    '<div class="view-head">' +
      back(fromGame ? 'resume' : 'title', fromGame ? 'Back to play' : 'Main menu') +
      '<div class="signature"><b>' +
      (model.group ? 'THE CREW' : full[model.index]) +
      '</b><small>BRICKSIDE &nbsp; / &nbsp; MOMENTUM</small></div></div>' +
      '<div class="spin" role="img" aria-label="Mac, Dillon and Sean in 3D. Drag to rotate."></div>' +
      '<div class="inspect"><div class="gesture">Drag to rotate</div><div class="tray">' +
      btn('previous', icon('back'), 'stepper') +
      btn(
        'cycle',
        moveNames[pose] + ' <small>' + fmt(pose + 1) + ' / ' + fmt(moves.length) + '</small>',
        'pose',
      ) +
      btn('nextpose', icon('go'), 'stepper') +
      btn('zoom', model.close ? 'Full body' : 'Close up', 'portrait-zoom') +
      '</div>' +
      '<div class="tray">' +
      btn('lineup', 'All', 'cast-choice ' + (model.group ? 'on' : '')) +
      choices +
      (!model.group && (!fromGame || state.hero !== 3)
        ? btn(
            'usehero',
            save.hero === model.index ? 'Selected' : 'Play as ' + founders[model.index],
            'portrait-zoom',
          )
        : '') +
      '</div></div>',
    'portrait',
  )
  const surface = screen.querySelector('.spin')
  surface.onpointerdown = (e) => {
    surface.setPointerCapture(e.pointerId)
    drag = { x: e.clientX, r: model.rotation }
  }
  surface.onpointermove = (e) => {
    if (drag) model.rotation = drag.r + (e.clientX - drag.x) * 0.012
  }
  surface.onlostpointercapture = () => (drag = null)
  surface.ondblclick = () => command('zoom')
  preparePreview()
}
function display(now) {
  if (!preview || document.hidden || now - lastDisplay < (options.small ? 32 : 20)) return
  const dt = Math.min((now - lastDisplay) * 0.001, 0.11)
  lastDisplay = now
  displayTime += dt
  if (mode === 'viewer') {
    const dx =
      (input.keys.KeyD || input.keys.ArrowRight ? 1 : 0) - (input.keys.KeyA || input.keys.ArrowLeft ? 1 : 0)
    model.rotation += dt * dx * 2
  }
  model.active = mode === 'viewer'
  try {
    preview.frame(world.gl, options.still ? 0 : displayTime, options.still && !model.active ? 0 : dt, model)
    screen.classList.add('lit')
  } catch (e) {
    preview = null
    console.error(e)
  }
}
document.addEventListener('pointermove', (e) => {
  if (mode === 'title') model.hover = (e.clientX / innerWidth - 0.5) * 2
})
addEventListener('keydown', (e) => {
  if (!e.repeat && mode === 'viewer' && e.code === 'KeyZ') command('zoom')
})
const isEnd = () => save.mission === story.length
function menu() {
  preparePreview()
  model.active = false
  drag = null
  ++version
  side = null
  roaming = false
  state = null
  el('overlay').getContext('2d').clearRect(0, 0, innerWidth, innerHeight)
  el('activity').hidden = true
  el('activity').innerHTML = ''
  const existing = save.mission || save.step || save.mark
  const entry = isEnd() ? 'The reunion' : save.mission || save.step || save.mark ? 'Continue' : 'Start story'
  const chapter = isEnd()
    ? 'Story complete'
    : existing
      ? 'Ch. ' + fmt(save.mission + 1) + ' · ' + story[save.mission].name
      : ''
  render(
    'title',
    '<div class="topflag">' +
      icon('bolt') +
      'Philadelphia &nbsp; / &nbsp; PA</div><div class="home"><div class="wordmark"><h1><b>AGENCY</b><b>WARS</b></h1><i class="flash"></i><div class="tape">SAVE MOMO</div></div><div class="main-menu">' +
      primary('story', entry) +
      [
        ['roam', 'car', 'Free ride'],
        ['jobs', 'flag', 'Side jobs'],
        ['settings', 'settings', 'Options'],
      ]
        .map(([cmd, i, name]) => btn(cmd, icon(i) + name, 'menurow'))
        .join('') +
      '</div></div>' +
      btn('viewer', '<i></i> View crew <kbd>V</kbd>', 'peek') +
      '<button class="sound" data-do="mute" aria-label="' +
      (options.muted ? 'Turn sound on' : 'Mute sound') +
      '">' +
      icon(options.muted ? 'mute' : 'sound') +
      '</button><div class="bottomline"><span>' +
      (input.touch
        ? 'Touch controls'
        : input.pad
          ? '<kbd>A</kbd> Select &nbsp; <kbd>B</kbd> Back'
          : '<kbd>Enter</kbd> Select &nbsp; <kbd>↑ ↓</kbd> Move') +
      '</span><span>' +
      (chapter || 'Save slot ' + (slot + 1)) +
      '</span></div>',
    'title',
  )
  if (!storage) toast('Local saving is unavailable', 4000)
}
function backToMenu() {
  if (menuOrigin === 'pause') pause()
  else if (menuOrigin === 'results') results()
  else if (menuOrigin === 'brief') brief()
  else menu()
}
function settings(pos = 0) {
  const on = (b) => (b ? 'On' : 'Off')
  panel(
    'settings',
    'Game options',
    'Set the tone',
    wide(
      option('mute', 'Sound', on(!options.muted)) +
        option('music', 'Radio', on(options.music)) +
        option('high', 'High camera', on(options.high)) +
        option('small', 'Graphics', options.small ? 'Light' : 'Full') +
        option('still', 'Camera shake', on(!options.still)) +
        option('lighter', 'Lighter load', on(save.lighter)),
    ) +
      '<p class="tiny">Lighter load gives you more time and softer hits from the next checkpoint.</p>' +
      row('help', 'Controls', 'Keyboard / pad / touch') +
      (menuOrigin === 'title' ? row('slots', 'Save slots', 'Slot ' + (slot + 1)) : '') +
      back(),
    'still',
    true,
    pos,
  )
}
function help() {
  const moves = [
    ['Move / look', 'WASD · Q/C &nbsp; / &nbsp; sticks'],
    ['Run / jump', 'Shift · Space &nbsp; / &nbsp; A'],
    ['Jab / heavy', 'J · K &nbsp; / &nbsp; X · Y'],
    ['Guard / dodge', 'L · X &nbsp; / &nbsp; RB · B'],
    ['Hype blast', 'F &nbsp; / &nbsp; RT'],
    ['Momo pulse', 'J &nbsp; / &nbsp; X'],
    ['Enter or exit in Free ride', 'E &nbsp; / &nbsp; LB'],
    ['Accelerate / brake', 'W · S &nbsp; / &nbsp; RT · LT'],
    ['Boost / drift', 'F · Space &nbsp; / &nbsp; RB · A'],
    ['Recenter / map', 'R · M &nbsp; / &nbsp; R3 · View'],
    ['Rotate tile / help', 'Enter · H &nbsp; / &nbsp; A · Y'],
    ['On air', 'D F J K &nbsp; / &nbsp; X A Y B'],
    ['Pause / back', 'Esc &nbsp; / &nbsp; Menu / B'],
    ['View crew', 'V · Drag to rotate'],
    ['Switch founder', '1 · 2 · 3 &nbsp; / &nbsp; Pause'],
  ]
  panel(
    'help',
    'Keyboard  /  Xbox',
    'Controls',
    wide(moves.map((a) => line(...a)).join('')) +
      '<p>Touch the left stick to move. Hold a button on the right to use it. Tap the map to expand. Build Hype by landing hits. A full blue meter powers a crowd-clearing blast.</p>' +
      back('settingsReturn'),
    'still',
    true,
  )
}
function slots() {
  panel(
    'slots',
    'Saved on this device',
    'Save slots',
    '<p>Switch slots to start a fresh story without losing your progress.</p>' +
      [0, 1, 2]
        .map((i) => {
          const a = saved(i)
          return row(
            'slot-' + i,
            'Slot ' + (i + 1) + (i === slot ? ' · Active' : ''),
            a
              ? (a.mission === 44 ? 'Complete' : 'Ch. ' + fmt(a.mission + 1)) + ' / ' + duration(a.time)
              : 'New story',
          )
        })
        .join('') +
      row('export', 'Download save', 'JSON') +
      row('import', 'Load backup', 'Empty slot only') +
      '<input id="file" hidden type="file" accept=".json,application/json">' +
      back('settingsReturn'),
  )
  el('file').onchange = async (e) => {
    const f = e.target.files[0]
    if (!f) return
    if (f.size > 300000) return toast('This file is too large')
    const data = loadSave(await f.text())
    if (!data || saved(slot)) return toast('Pick a valid save and an empty slot')
    if (store(slotKey(), JSON.stringify(data))) adopt()
    else {
      save = data
      menu()
      toast('Backup opened for this session · Storage unavailable', 5000)
    }
  }
}
function jobs(i = 0) {
  page = i
  panel(
    'jobs',
    'Beth’s board   /   ' + Object.keys(save.scores).length + ' of 40',
    'Side jobs',
    '<div class="tabs">' +
      districts.map(([d], j) => btn('tab-' + j, d, i === j ? 'on' : '')).join('') +
      '</div>' +
      wide(
        gigs
          .map((g, j) =>
            g.district === i
              ? row(
                  'job-' + j,
                  g.name.split(' / ')[0],
                  save.jobs[j] ? 'Resume' : save.scores[g.id] ? clock(save.scores[g.id]) : g.contact,
                )
              : '',
          )
          .join(''),
      ) +
      '<p class="tiny">Two stages each. Cash, upgrades and best times carry over. Each job has its own checkpoint.</p>' +
      back('title'),
    'still',
    true,
    i,
  )
}
function garage(pos = 0) {
  panel(
    'garage',
    currency(save.coins) + '  /  ' + save.rep + ' rep',
    'Rafi’s garage',
    '<div class="tabs">' +
      founders
        .slice(0, 3)
        .map((v, i) => btn('hero-' + i, v, save.hero === i ? 'on' : ''))
        .join('') +
      '</div>' +
      sub(founders[save.hero] + ' · ' + talents[save.hero]) +
      wide(
        perks
          .map(([v, t], i) =>
            row(
              'buy-' + i,
              v + ' ' + save.parts[i] + '/4',
              save.parts[i] === 4 ? 'Max' : currency(cost(save, i)),
              save.parts[i] === 4 || cost(save, i) > save.coins,
            ),
          )
          .join(''),
      ) +
      '<p class="tiny">Heart adds health. Torque improves acceleration. Grit adds power. Coil boosts Momo. Grip protects cargo. Tempo widens the beat window.</p>' +
      row('paint', 'Car color', ['Flame', 'Sky', 'Honey', 'Mint'][save.ride]) +
      back(),
    'still',
    true,
    pos,
  )
}
function brief() {
  if (isEnd() && !side) return ending()
  const { job, step, beat } = context(save, side)
  const intro = step === 0 ? '<p><b>' + job.contact + '</b> &nbsp; ' + job.brief + '</p>' : ''
  const [kind, desc] = modes[beat.kind]
  const zones = jobID(job) + '   /   ' + (side ? districts[job.district][0] : acts[job.act])
  panel(
    'brief',
    zones,
    job.name,
    intro +
      sub('Stage ' + (step + 1) + ' of ' + job.steps.length + ' · ' + kind) +
      callout(beat.title, desc) +
      primary('launch', step || (side || save).mark ? 'Resume stage' : 'Play') +
      row('garage', 'Crew & garage', founders[save.hero] + '   /   ' + currency(save.coins)) +
      back(side ? 'jobs' : 'title'),
    'over act act' + job.act,
  )
}
function ending() {
  panel(
    'ending',
    'Story complete   /   44 of 44',
    'Momo is home',
    '<p>' +
      story.at(-1).wrap +
      '</p><p>The market is open. Rafi hands you the keys. From the passenger seat, two white eyes blink back at you.</p>' +
      line('Time in play', duration(save.time)) +
      line('Best combo', save.bestCombo + '×') +
      line('Blocks won', save.turf.length) +
      line('Calling cards', save.cards.length + ' / 75') +
      line('Side jobs', Object.keys(save.scores).length + ' / 40') +
      primary('roam', 'Ride with Momo') +
      row('jobs', 'Side jobs') +
      back('title', 'Title screen'),
    'over act act3',
  )
}
function pause() {
  if (!state || state.result) return
  flush()
  if (mode === 'conflict') return
  panel(
    'pause',
    jobID(state.job) + '   /   ' + state.job.name,
    'Paused',
    sub(state.beat.title) +
      '<p>' +
      (state.roam ? 'Take a car, collect cream cards or enter a red turf circle on foot.' : modes[state.k][1]) +
      '</p>' +
      primary('resume', 'Resume') +
      wide(
        row('map', 'Map', 'M', isPuzzle(state.k)) +
          row('garage', 'Crew & garage', currency(save.coins)) +
          row('viewer', 'View crew', 'V') +
          row('retry', 'Retry', 'Checkpoint') +
          row('settings', 'Options', 'Controls'),
      ) +
      '<p class="tiny">' +
      (storage
        ? side
          ? 'Side job checkpoint saved'
          : roaming
            ? 'Cards and cash saved'
            : 'Saved through the last checkpoint'
        : 'Local saving unavailable') +
      '   /   ' +
      duration(save.time) +
      '</p>' +
      back('title', 'Title screen'),
    'over',
  )
}
function showMap() {
  if (!state || isPuzzle(state.k)) return
  panel(
    'map',
    state.walls ? 'Night shift' : 'Philadelphia',
    state.walls ? 'Vent map' : 'City map',
    '<canvas id="map" width="660" height="660"></canvas><p class="tiny">Gold · route &nbsp; / &nbsp; Blue · you &nbsp; / &nbsp; Red · rivals &nbsp; / &nbsp; Cream · cards</p>' +
      primary('resume', 'Back to play'),
  )
  drawMap(el('map').getContext('2d'), state, 330, 330, 646, true)
}
function results() {
  const s = state
  if (s.result !== 'won') {
    panel(
      'results',
      s.job.name + '   /   ' + s.beat.title,
      'Out of office',
      '<p>' +
        s.result +
        '</p>' +
        primary('retry', s.roam ? 'Back to the block' : 'Retry checkpoint') +
        (!s.roam && ((s.side || save).tries >= 3 || save.lighter) ? sub('Lighter load active on retry') : '') +
        row('settings', 'Options', 'Difficulty & controls') +
        back('title', 'Title screen'),
      'over',
    )
    return
  }
  if (s.complete && !s.side && isEnd()) return ending()
  const next = s.job.steps[s.step + 1]
  if (s.complete) {
    const go = s.side ? primary('jobs', 'Back to the board') : primary('next', 'Next chapter')
    panel(
      'results',
      jobID(s.job) + ' complete  /  +' + currency(s.payout),
      s.job.name,
      '<p>' +
        s.job.wrap +
        '</p>' +
        line('Time', clock(s.finishedTime)) +
        line('Reputation', save.rep) +
        go +
        row('garage', 'Crew & garage', currency(save.coins)) +
        back('title', 'Title screen'),
      'over',
    )
  } else {
    panel(
      'results',
      'Stage ' + (s.step + 1) + ' of ' + s.job.steps.length + '   /   +' + currency(s.payout),
      'Stage clear',
      sub(s.job.name + '   /   ' + clock(s.elapsed + s.t)) +
        callout(next.title, modes[next.kind][1]) +
        primary('launch', 'Continue') +
        row('garage', 'Crew & garage', currency(save.coins)) +
        back('title', 'Title screen'),
      'over',
    )
  }
}

function onSize() {
  resize()
  world?.size(options.small)
  if (mode !== 'viewer' && state && state === world?.s && !isPuzzle(state.k)) world.draw(state, 0, options)
}
function resume() {
  model.active = false
  drag = null
  mode = 'play'
  screen.hidden = true
  el('hud').hidden = false
  edge = {}
  input.clear()
  prev = performance.now()
  if (isPuzzle(state.k)) puzzle(state, input)
  else world.draw(state, 0, options)
  hud(state, world, input)
}
async function launch() {
  const id = ++version
  panel(
    'loading',
    'Agency Wars',
    'Rolling out',
    '<p>Entering ' +
      (roaming ? 'Philadelphia' : context(save, side).job.name) +
      '…</p>' +
      back('title', 'Cancel'),
    'over',
  )
  el('activity').hidden = true
  el('activity').innerHTML = ''
  el('overlay').getContext('2d').clearRect(0, 0, innerWidth, innerHeight)
  clearTimeout(plusTimer)
  el('plus').textContent = ''
  try {
    const s = start(save, side, roaming)
    if (!isPuzzle(s.k)) {
      const { World } = await import('./world.js')
      await document.fonts.load('60px Label')
      if (id !== version) return
      if (!world) {
        world = new World(el('city'))
        world.size(options.small)
      }
      await world.load(s, () => id === version)
    }
    if (id !== version) return
    state = s
    resume()
    flush()
    if (s.roam) plus('Find a car · Red zones start fights')
    if (s.walls) plus(s.k === 'U' ? 'Pulse near the gold bot' : 'Follow the gold dot')
    if (s.k === 'E') plus('Boost past the gray cars')
    if (s.assisted && !s.roam) toast('Lighter load')
  } catch (error) {
    console.error(error)
    if (id === version)
      panel(
        'error',
        'Game paused',
        'Couldn’t load the stage',
        '<p>Check your connection and WebGL support, then retry. Your last checkpoint is safe.</p>' +
          primary('retry', 'Retry') +
          back('title', 'Title screen'),
      )
  }
}
function command(id) {
  sound.wake()
  sound.fx('select')
  const [action, value] = id.split('-'),
    n = Number(value)
  if (action === 'adopt') return adopt()
  if (action !== 'export' && !checkVersion()) return
  if (action === 'title') {
    flush()
    menu()
  }
  if (action === 'viewer') return viewer()
  if (action === 'focus') {
    model.index = n
    model.group = false
    model.rotation = 0
    return viewer()
  }
  if (action === 'lineup') {
    model.group = true
    model.rotation = 0
    return viewer()
  }
  if (action === 'usehero' && (!fromGame || state.hero !== 3)) {
    save.hero = model.index
    if (fromGame && state.hero !== 3) state.hero = model.index
    flush()
    if (mode === 'conflict') return
    return fromGame ? resume() : menu()
  }
  if (action === 'zoom') {
    model.close = !model.close
    return viewer()
  }
  if (['cycle', 'nextpose', 'previous'].includes(action)) {
    model.pose =
      moves[(moves.indexOf(model.pose) + (action === 'previous' ? -1 : 1) + moves.length) % moves.length]
    return viewer()
  }
  if (action === 'story') {
    roaming = false
    side = null
    brief()
  }
  if (action === 'jobs') {
    side = null
    roaming = false
    jobs(page)
  }
  if (action === 'tab') jobs(n)
  if (action === 'job') {
    side = save.jobs[n] || { index: n, step: 0, tries: 0, clock: 0 }
    roaming = false
    brief()
  }
  if (action === 'next') brief()
  if (action === 'roam') {
    roaming = true
    side = null
    launch()
  }
  if (action === 'launch' || action === 'retry') launch()
  if (action === 'pause') pause()
  if (action === 'resume') resume()
  if (action === 'map') showMap()
  if (action === 'back') backToMenu()
  if (action === 'settings' || action === 'garage') {
    menuOrigin = mode
    if (action === 'settings') settings()
    else garage()
  }
  if (action === 'settingsReturn') settings()
  if (action === 'help') help()
  if (action === 'slots') slots()
  if (action === 'slot') {
    slot = n
    store(saveSlotPrefix + '.slot', String(n))
    adopt()
  }
  if (action === 'export') {
    const blob = new Blob([JSON.stringify(save)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'agency-wars-slot-' + (slot + 1) + '.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }
  if (action === 'import') {
    if (saved(slot)) toast('First switch to an empty slot')
    else el('file').click()
  }
  if (action === 'paint') {
    save.ride = (save.ride + 1) % 4
    flush()
    garage(point)
  }
  if (action === 'hero') {
    save.hero = n
    if (state && state.hero !== 3) state.hero = n
    flush()
    garage(n)
  }
  if (action === 'buy') {
    if (buy(save, n)) {
      toast(perks[n][0] + ' upgraded')
      flush()
    }
    garage(point)
  }
  if (action === 'aid' && mode === 'play') tile(state, 0, true)
  if (['music', 'small', 'still', 'high', 'mute', 'lighter'].includes(action)) {
    if (action === 'lighter') {
      save.lighter = !save.lighter
      flush()
    } else {
      const k = action === 'mute' ? 'muted' : action
      options[k] = !options[k]
      sound.muted = options.muted
      store(saveSlotPrefix + '.options', JSON.stringify(options))
      if (action === 'small') onSize()
    }
    if (mode === 'title') menu()
    else settings(point)
  }
}
function onPress(v, lane, pad = false) {
  sound.wake()
  if (v === 'crew' && (mode === 'title' || mode === 'play' || mode === 'pause')) return viewer()
  if (mode === 'viewer') {
    if (v === 'pause' || v === 'dodge' || v === 'view' || v === 'crew') return command(fromGame ? 'resume' : 'title')
    if (['one', 'two', 'three'].includes(v)) return command('focus-' + ['one', 'two', 'three'].indexOf(v))
    if (v === 'action')
      return command(model.group ? 'focus-0' : model.index === 2 ? 'lineup' : 'focus-' + (model.index + 1))
    if (v === 'special' && !model.group && (!fromGame || state.hero !== 3)) return command('usehero')
    if (v === 'hit' || v === 'heavy') return command('zoom')
    if ((v === 'jump' || v === 'confirm') && !pad && buttons().includes(document.activeElement))
      return document.activeElement.click()
    if (v === 'jump' || v === 'confirm' || v === 'down') return command('nextpose')
    if (v === 'up') return command('previous')
    return
  }
  if (mode !== 'play') {
    if (v === 'pause' || (pad && v === 'dodge')) {
      if (mode === 'conflict') return adopt()
      if (mode === 'pause' || mode === 'map') resume()
      else if (mode === 'settings' || mode === 'garage') backToMenu()
      else if (mode === 'slots' || mode === 'help') settings()
      else if (mode !== 'title') menu()
      return
    }
    if (v === 'map' && mode === 'map') {
      resume()
      return
    }
    if (['down', 'right', 'up', 'left'].includes(v)) {
      select(point + (v === 'down' || v === 'right' ? 1 : -1))
      sound.fx('select')
    }
    if (v === 'confirm' || v === 'jump') {
      const list = buttons()
      if (document.activeElement && list.includes(document.activeElement))
        point = list.indexOf(document.activeElement)
      list[point]?.click()
    }
    return
  }
  if (v === 'pause') {
    pause()
    return
  }
  if (v === 'map') {
    showMap()
    return
  }
  const s = state
  if (s.k === 'J') {
    if (lane !== undefined) edge.lane = lane
    return
  }
  if (s.k === 'P') {
    const q = s.puzzle
    if (v === 'jump' || v === 'confirm' || v === 'hit') tile(s, q.cursor)
    else if (v === 'heavy' || v === 'special') tile(s, q.cursor, true)
    else if (['up', 'down', 'left', 'right'].includes(v))
      q.cursor = (q.cursor + { up: -q.n, down: q.n, left: -1, right: 1 }[v] + q.n * q.n) % (q.n * q.n)
    return
  }
  if (v === 'view') edge.reset = true
  if (v === 'guard') edge.block = true
  if (['one', 'two', 'three'].includes(v) && state.hero !== 3) {
    state.hero = save.hero = ['one', 'two', 'three'].indexOf(v)
  }
  edge[v] = true
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (b?.dataset.do) {
    const index = buttons().indexOf(b)
    if (index !== -1) point = index
    command(b.dataset.do)
  }
  if (mode === 'play' && b?.dataset.tile !== undefined) tile(state, +b.dataset.tile)
})
document.addEventListener('pointerdown', (e) => {
  const key = e.target.closest('[data-lane]')
  if (mode === 'play' && key) edge.lane = +key.dataset.lane
})
let lastWrite = 0
function events(s) {
  if (s.checkpoint) {
    ;(side || save).mark = s.checkpoint
    s.checkpoint = null
    flush()
  }
  for (const e of s.events) {
    sound.fx(e.type, e.text)
    if (!isPuzzle(s.k)) world.effect(e)
    if (
      e.text &&
      ['wave', 'gate', 'super', 'block', 'hurt'].includes(e.type) &&
      e.text !== 'Guard' &&
      !String(e.text).startsWith('−')
    )
      plus(e.text)
  }
  s.events.length = 0
}
function loop(now) {
  const held = input.read(state?.car)
  if (input.pad !== wasPad) {
    wasPad = input.pad
    if (mode === 'title') menu()
  }
  if (mode === 'viewer' && input.pad) model.rotation += held.x * 0.034
  if (mode === 'viewer' || mode === 'title') display(now)
  if (mode === 'play') {
    const s = state
    const dt = Math.min(0.18, Math.max(0, (now - prev) * 0.001))
    const k = {
      ...held,
      ...edge,
      action: edge.action,
      dodge: edge.dodge,
      jump: edge.jump,
      block: edge.block,
      reset: edge.reset,
    }
    edge = {}
    let left = dt
    while (left > 0 && !s.result) {
      const part = Math.min(1 / 60, left)
      tick(s, part, k)
      k.action = k.dodge = k.jump = k.block = k.reset = false
      k.lane = undefined
      left -= part
    }
    events(s)
    if (mode !== 'play') {
      prev = now
      requestAnimationFrame(loop)
      return
    }
    if (isPuzzle(s.k)) puzzle(s, input)
    else world.draw(s, dt, options)
    hud(s, world, input)
    sound.update(s, options.music)
    if (now - lastWrite > 6000) {
      flush()
      lastWrite = now
    }
    if (s.result) {
      settle(s)
      flush()
      sound.fx(s.result === 'won' ? 'won' : 'miss')
      results()
    }
  }
  prev = now
  requestAnimationFrame(loop)
}
addEventListener('resize', onSize)
addEventListener('pagehide', flush)
el('city').addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  if (mode === 'play') pause()
  toast('Graphics paused · Reload to recover your checkpoint', 8000)
})
onSize()
menu()
if (location.hash === '#crew' || location.hash === '#dillon') {
  viewer()
  if (location.hash === '#dillon') {
    model.group = false
    model.index = 0
    model.close = true
    viewer()
  }
}
requestAnimationFrame(loop)
