import { beginFight, recordDefault, rivals, rings, fightTips } from './brawl.js'
import { shot, clearShot } from './cinema.js'
import { runnerPanel, runnerAction, runnerLine } from './runners.js'
import { startFlight, mailScore } from './windways.js'
import {
  startFrequency,
  fieldTick,
  skillPoints,
  hubs,
  neighborhoods,
  grant,
  standing,
  tune,
  arrive,
  chooseSide,
  canSign,
  names,
  tapeLines,
} from './frequency.js'
import {
  airMap,
  conversation,
  confirmSide,
  report,
  logPage,
  transitPage,
  tapePage,
  tuningPage,
  lineFor,
  effects,
  archive,
} from './frequency-ui.js'
import { marketPanel, marketAction, marketTarget, marketNames } from './market.js'
import { startRelay } from './tuning.js'
import { districtOf, dist } from './city.js'
import { enterBelow } from './underground.js'
import { fleet, models, finishes, paints } from './fleet.js'
import { surveyBody, connectSurvey } from './atlas-ui.js'
import { streetStop, nearestPlace } from './region.js'
import { beginRun } from './street-run.js'
import { setRoute } from './travel.js'
import { reels, radio, credits, reelLength, lineAt, actTime } from './reels.js'
import { stageKey, challenge, rank, badges, cityPin } from './navigation.js'
import { story, gigs, founders, modes, districts, acts, perks, talents } from './story.js'
import {
  start,
  cards,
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
import { menuCue, endings } from './score.js'
import { briefer } from './voice.js'
import { announcer, homecoming, premise, trailhead } from './calls.js'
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
  sound.quiet()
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
  scenes: true,
  voices: true,
  autoNext: true,
  turnHelp: false,
  station: 0,
  weather: 0,
  high: false,
  still: matchMedia('(prefers-reduced-motion: reduce)').matches,
  small: innerWidth < 760,
  muted: false,
  dayMenu: false,
}
try {
  Object.assign(options, JSON.parse(read(saveSlotPrefix + '.options')) || {})
} catch {}
sound.muted = options.muted
sound.cast.on = options.voices
function flush() {
  if (replaying) return
  persistMain()
}
function persistMain() {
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
    !save.model &&
    !save.lighter
  )
    return
  const value = JSON.stringify(save)
  if (value === observed) return
  store(slotKey(), value)
  if (read(slotKey()) === value) observed = value
}
let radioDismiss
function broadcast(name, line) {
  const box = el('radio')
  box.firstElementChild.textContent = name
  box.lastElementChild.textContent = line
  box.hidden = false
  sound.say(briefer(name), line, { radio: true })
  clearTimeout(radioDismiss)
  radioDismiss = setTimeout(() => (box.hidden = true), 4200)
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
  '<button data-do="' +
  cmd +
  '" class="' +
  cls +
  '" ' +
  (disabled ? 'disabled' : '') +
  '>' +
  body +
  '</button>'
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
  sound.quiet()
  if (id !== 'title') cover?.pause()
  finishTrip?.()
  clearShot(screen)
  if (mode === 'film' && id !== 'film') {
    film = null
    world?.film?.reset()
  }
  if (id !== 'results') auto = 0
  mode = id
  edge = {}
  input.clear()
  screen.hidden = false
  screen.style.cursor = ''
  el('notice').textContent = ''
  screen.className = cls
  screen.innerHTML = content
  el('hud').hidden = true
  el('activity').hidden = true
  select(focus, input.pad)
  backing()
}
// Menus, scenes and endings have their own cues. In-game panels keep the street playing.
function backing() {
  if (mode === 'play' || ['air', 'map', 'results', 'boutresult', 'replayed', 'loading'].includes(mode)) return
  sound.theme(options.music ? menuCue(mode, film?.id, !state) : null)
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
  cover,
  viewerLoad,
  openingLoad,
  displayTime = 0,
  lastDisplay = 0,
  fromGame = false
async function preparePreview(crew = false) {
  if (crew ? preview || viewerLoad : cover || openingLoad) return
  if (crew) viewerLoad = true
  else openingLoad = true
  try {
    const { World } = await import('./world.js')
    if (!world) {
      world = new World(el('city'))
      world.size(options.small)
    }
    if (crew) preview = await world.showcase()
    else {
      const { Opening } = await import('./opening.js')
      cover = new Opening()
    }
  } catch (error) {
    console.warn(error.message)
    if (mode === 'viewer') toast('Check your connection and WebGL support to view the crew.', 5000)
  } finally {
    if (crew) viewerLoad = false
    else openingLoad = false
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
  preparePreview(true)
}
function display(now) {
  const displayScene = mode === 'viewer' ? preview : cover
  if (!displayScene || document.hidden || now - lastDisplay < (options.small ? 32 : 20)) return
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
    displayScene.frame(
      world.gl,
      options.still ? 0 : displayTime,
      options.still && !model.active ? 0 : dt,
      model,
    )
    screen.classList.add('lit')
  } catch (e) {
    if (mode === 'viewer') preview = null
    else cover = null
    console.error(e)
  }
}
document.addEventListener('pointermove', (e) => {
  if (mode === 'title') model.hover = (e.clientX / innerWidth - 0.5) * 2
})
addEventListener('keydown', (e) => {
  if (!e.repeat && mode === 'viewer' && e.code === 'KeyZ') command('zoom')
})
let archiveAct = 0,
  replaying = null,
  film = null,
  auto = 0
const medalName = ['', 'Bronze', 'Silver', 'Gold']
const inPlay = () => replaying || save
function medalRow(s) {
  const mark = challenge(s)
  return s.medal
    ? '<div class="medal m' + s.medal + '"><span>' + medalName[s.medal] + '</span>' + mark[1] + '</div>'
    : ''
}
function journal(i = actTime(Math.min(save.mission, 43))) {
  archiveAct = i
  const chapters = story
    .map((ch, j) => {
      if (ch.act !== i) return ''
      const done = j < save.mission,
        current = j === save.mission
      const count = ch.steps.filter((_, k) => save.medals[ch.id + '.' + k] === 3).length
      return row(
        done ? 'repeat-' + j : 'story',
        fmt(ch.id) + '   ' + ch.name,
        done ? 'Replay · ' + count + '/' + ch.steps.length : current ? 'Continue' : 'Locked',
        !done && !current,
      )
    })
    .join('')
  const scenes = Object.keys(reels).filter((id) => +id <= save.mission && story[id - 1].act === i)
  panel(
    'journal',
    'Progress   /   ' + badges[rank(save.rep)],
    'The story so far',
    '<div class="tabs">' +
      acts
        .map((title, index) =>
          btn('act-' + index, 'Act ' + (index + 1), 'actbtn ' + (index === i ? 'on' : '')),
        )
        .join('') +
      '</div>' +
      sub(acts[i] + '   /   ' + save.mission + ' of 44 complete') +
      wide(chapters) +
      (scenes.length
        ? sub('Screening room') +
          '<div class="tabs">' +
          scenes.map((id) => btn('movie-' + id, reels[id][0])).join('') +
          '</div>'
        : '') +
      '<p class="tiny">Replays keep improved medals and leave your cash and main checkpoint intact.</p>' +
      line('Gold objectives', Object.values(save.medals).filter((v) => v === 3).length + ' / 353') +
      line('County golds', save.countyWins.length + ' / 11') +
      line('Skyline signals', save.lookouts.length + ' / 12') +
      line('Free ride blocks', save.liberated.length + ' / 15') +
      line('Calling cards', save.cards.length + ' / 75') +
      back('title'),
    'still',
    true,
    i,
  )
}
function creditsPage() {
  panel(
    'credits',
    'Agency Wars   /   Philadelphia',
    'Roll credits',
    credits.map(([a, b]) => line(a, b)).join('') +
      '<p>Every shop is open. Momo is free. Take the wheel or explore the city with him.</p>' +
      '<p class="tiny"><a class="credit-link" href="./assets/VEHICLES.txt" target="_blank" rel="noopener">Vehicle and environment credits</a></p>' +
      primary('roam', 'Free ride') +
      back('title', 'Main menu'),
    'still',
    true,
  )
}
function finishReel() {
  const archive = film?.archive
  film = null
  world?.film?.reset()
  if (archive) return journal(archiveAct)
  return results()
}
async function showReel(id, archive = false) {
  const token = ++version
  film = { id, archive, t: 0, ready: false, line: -1 }
  render(
    'film',
    '<div class="cinema-top">' +
      tag('Chapter ' + fmt(id) + '  /  ' + reels[id][0]) +
      btn('skip', 'Skip  ›', 'cut-skip') +
      '</div><div class="subtitles"><b id="who"></b><span id="words">Tuning in…</span></div><div id="leader"></div>',
    'cinema',
  )
  try {
    if (!world) {
      const { World } = await import('./world.js')
      if (mode !== 'film' || version !== token) return
      if (!world) {
        world = new World(el('city'))
        world.size(options.small)
      }
    }
    await world.prepareFilm()
    if (!film || token !== version || mode !== 'film') return
    film.ready = true
  } catch {
    if (token === version && mode === 'film') {
      finishReel()
      toast('Scene unavailable · Replay from Chapters')
    }
  }
}
function filmFrame(dt) {
  if (!film?.ready || document.hidden) return
  // A cut waits for the line to finish, up to two and a half seconds.
  const cut = (film.line + 1) * 3.4
  if (film.line >= 0 && film.t + dt >= cut && sound.cast.playing && (film.held = (film.held || 0) + dt) < 2.5)
    film.t = cut - 0.001
  else film.t += dt
  if (film.t >= reelLength) return finishReel()
  const [who, words] = lineAt(film.id, film.t)
  const at = Math.floor(film.t / 3.4)
  if (film.line !== at) {
    film.line = at
    film.held = 0
    el('who').textContent = who
    el('words').textContent = words
    if (options.voices) sound.say(who, words)
    else sound.fx(who === 'Momo' ? 'gate' : 'select')
  }
  el('leader').style.transform = 'scaleX(' + film.t / reelLength + ')'
  world.film.draw(world.gl, film.id, film.t, dt, options.still)
}
function intermission(dt) {
  if (!auto || document.hidden || !document.hasFocus() || (input.pad && point !== 0)) return
  auto = Math.max(0, auto - dt)
  const bar = el('autobar')
  if (bar) bar.style.transform = 'scaleX(' + auto / 6 + ')'
  if (!auto && mode === 'results') launch()
}
function rideMomo() {
  if (!state?.roam || save.mission < 44 || state.car) return
  state.hero = state.hero === 3 ? save.hero : 3
  state.p.attack = 0
  state.p.dodge = 0
  state.p.hype = 100
  resume()
  plus(state.hero === 3 ? 'Momo · Hype ready' : founders[state.hero])
}

const isEnd = () => save.mission === story.length
const nightSky = () => !!(isEnd() || save.frequency?.ending || save.fights?.cleared === 63)
function menu() {
  expedition = false
  exhibition = tour = null
  sparReady = false
  encounter = null
  transferLine = ''
  workshop = null
  replaying = null
  if (
    !location.hash ||
    version ||
    ![
      '#garage',
      '#drive',
      '#philly',
      '#trail',
      '#crew',
      '#dillon',
      '#dillon-full',
      '#mac',
      '#sean',
      '#world',
      '#fight',
      '#arena',
    ].includes(location.hash)
  )
    preparePreview()
  model.active = false
  model.night = nightSky() && !options.dayMenu
  model.motion = !options.small && !options.still && options.scenes && !navigator.connection?.saveData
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
  const homeIcon = (n) => {
    const marks = {
      story: 'M12 6C8 3 4 4 2 5v14c3-1 6-2 10 0 4-2 7-1 10 0V5c-3-1-6-2-10 1v13',
      metro: 'M4 20V9h5v11m0-16h6v16m0-12h5v12M2 20h20M12 1v3',
      roam: 'M3 20 9 4m12 16L15 4m-3 0v3m0 4v3m0 4v3',
      drive: 'M3 16V9l3-5h12l3 5v7H3ZM6 16v3H3v-3m18 0v3h-3v-3M3 9h18M6 12h2m8 0h2',
      cars: 'M2 20V8l10-5 10 5v12M6 20V10h12v10M6 14h12M6 18h12',
      jobs: 'M3 21V3m0 1c7-5 11 5 18 0v11c-7 5-11-5-18 0',
      journal: 'M5 3h14v18H5V3Zm4 0v18m3-13h4m-4 4h4',
      viewer: 'M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 6 0 0 1 14 0M16 5a3 3 0 1 1 0 6m2 3c3 1 4 3 4 6',
      broadcast:
        'M8 8a6 6 0 0 0 0 8m8 0a6 6 0 0 0 0-8M5 5a10 10 0 0 0 0 14m14 0a10 10 0 0 0 0-14m-7 9a2 2 0 1 0 0-4 2 2 0 1 0 0 4v8',
    }
    return (
      '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' +
      marks[n] +
      '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    )
  }
  const label = save.frequency ? 'Continue world' : 'Open world'
  render(
    'title',
    '<div class="mast"><div class="game-logo"><h1 aria-label="Agency Wars"><svg viewBox="0 0 410 250" aria-hidden="true"><defs><linearGradient id="sunlit" x1="0" y1="0" x2="0.14" y2="1"><stop stop-color="#ffde6e"/><stop offset="1" stop-color="#ff722d"/></linearGradient><g id="mark"><text x="0" y="112" font-size="127" textLength="410" lengthAdjust="spacingAndGlyphs">AGENCY</text><text x="0" y="245" font-size="149" textLength="410" lengthAdjust="spacingAndGlyphs">WARS</text></g></defs><use href="#mark" y="7" fill="#07162c" stroke="#07162c" stroke-width="14" stroke-linejoin="round"/><use href="#mark" fill="#fff5db"/><text fill="url(#sunlit)" x="0" y="245" font-size="149" textLength="410" lengthAdjust="spacingAndGlyphs">WARS</text></svg></h1><div class="save">Save Momo</div></div>' +
      '<nav class="launches" aria-label="Play">' +
      btn(
        'adventure',
        homeIcon('broadcast') + '<span>' + label + '<small>The Last Frequency</small></span>' + icon('go'),
        'headline',
      ) +
      '<div class="head-to-head">' +
      btn('story', homeIcon('story') + '<span>' + entry + '</span>', 'legacy') +
      btn('fight', icon('bolt') + 'Fight Night', 'fight-now') +
      '</div>' +
      '<div class="play-grid">' +
      [
        ['drive', 'Drive'],
        ['cars', 'Garage'],
        ['metro', 'Explore Philly'],
        ['roam', 'Free ride'],
        ['jobs', 'Side jobs'],
        ['journal', 'Chapters'],
      ]
        .map(([cmd, name]) => btn(cmd, homeIcon(cmd) + name, 'route'))
        .join('') +
      '</div></nav></div>' +
      '<div class="tools">' +
      btn('viewer', homeIcon('viewer') + 'Crew', 'cast-link') +
      btn('settings', icon('settings') + 'Options', 'preferences') +
      '<button class="volume" data-do="mute" aria-label="' +
      (options.muted ? 'Turn sound on' : 'Mute sound') +
      '">' +
      icon(options.muted ? 'mute' : 'sound') +
      '</button></div>' +
      btn(
        'workshop',
        '<img src="./assets/momo.svg" width="23" alt="">Meet Momo' + icon('go'),
        'meet-link bot-pass',
      ) +
      '<div class="home-foot"><span>' +
      (input.touch
        ? 'Touch controls'
        : input.pad
          ? '<kbd>A</kbd> Select &nbsp; <kbd>B</kbd> Back'
          : '<kbd>↑</kbd> <kbd>↓</kbd> Move &nbsp; <kbd>Enter</kbd> Select') +
      '</span><span>Slot ' +
      fmt(slot + 1) +
      '</span></div>',
    'premiere',
  )
  screen.querySelector('.meet-link').onpointerenter = () => {
    model.salute = true
  }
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
        option('voices', 'Voices', on(options.voices)) +
        option('high', 'High camera', on(options.high)) +
        option('small', 'Graphics', options.small ? 'Light' : 'Full') +
        option('still', 'Camera shake', on(!options.still)) +
        option('lighter', 'Lighter load', on(inPlay().lighter)) +
        option('scenes', 'Story scenes', on(options.scenes)) +
        option('autoNext', 'Auto continue', on(options.autoNext)) +
        option('turnHelp', 'Turn assist', on(options.turnHelp)) +
        option('station', 'Station', ['88.8 WMOM', 'Night train', 'Lo-fi pier'][options.station]) +
        (nightSky() ? option('dayMenu', 'Menu skyline', options.dayMenu ? 'Sunset' : 'After dark') : ''),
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
    ['Driving camera', 'Drag on the street'],
    ['Fly or land in Philly', 'G &nbsp; / &nbsp; Y'],
    ['Climb or lower', 'Shift · L &nbsp; / &nbsp; A · RB'],
    ['Glide on Skyline Trail', 'Hold Space &nbsp; / &nbsp; A'],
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
let workshop = null
async function garageView() {
  const origin = mode
  if (origin === 'pause' && state?.k === 'L') {
    toast('This delivery uses the cargo van.')
    return
  }
  const key = ++version
  workshop = { origin, choice: save.model, paint: save.ride, rotation: -0.74, grab: null, t: 0 }
  panel('loading', 'Agency Wars', 'Opening the garage', back('title', 'Cancel'), 'over')
  try {
    const { World } = await import('./world.js')
    if (key !== version) return
    if (!world) {
      world = new World(el('city'))
      world.size(options.small)
    }
    await world.prepareCars()
    if (version !== key) return
    el('overlay').getContext('2d').clearRect(0, 0, innerWidth, innerHeight)
    render(
      'showroom',
      '<div class="display-info"><div>' +
        back('leavecars', 'Back') +
        '</div><div class="series">Rafi’s Garage <i></i> Philadelphia</div></div>' +
        '<div class="display-model"><small id="serial"></small><strong id="display-title"></strong></div>' +
        '<div class="turntable" aria-label="Drag to rotate the vehicle"></div>' +
        '<div class="display-tray"><div class="switcher">' +
        btn('vehicleprev', icon('back'), 'cycle-model') +
        '<div class="swatches">' +
        finishes
          .map((c, i) =>
            btn(
              'coat-' + i,
              '<span style="background:#' +
                c.toString(16).padStart(6, '0') +
                '" aria-label="' +
                paints[i] +
                '"></span>',
              'choice',
            ),
          )
          .join('') +
        '</div>' +
        btn('vehiclenext', icon('go'), 'cycle-model') +
        '</div>' +
        '<div id="paint-label"></div>' +
        primary('takecar', origin === 'title' ? 'Drive in Philly' : 'Use this car') +
        '</div>',
      'motorroom',
    )
    const stage = screen.querySelector('.turntable')
    stage.onpointerdown = (e) => {
      stage.setPointerCapture(e.pointerId)
      workshop.grab = { x: e.clientX, t: workshop.rotation }
    }
    stage.onpointermove = (e) => {
      if (workshop?.grab) workshop.rotation = workshop.grab.t + (e.clientX - workshop.grab.x) * 0.011
    }
    stage.onlostpointercapture = () => {
      if (workshop) workshop.grab = null
    }
    showModel()
  } catch (e) {
    if (key !== version) return
    console.error(e)
    menu()
    toast('Garage unavailable. Check your connection and try again.')
  }
}
function showModel() {
  const { choice, paint } = workshop
  el('serial').textContent =
    fmt(choice + 1) +
    '   /   ' +
    fmt(fleet.length) +
    '    ·    ' +
    ['Grand tourer', 'Track coupe', 'Muscle car', 'Sport utility', 'Pickup', 'Sedan', 'Panel van'][choice]
  el('display-title').textContent = models[choice]
  el('paint-label').textContent = (choice === 6 ? 'Fleet white' : paints[paint]) + '    /    Drag to rotate'
  screen.querySelectorAll('.swatches button').forEach((o, i) => {
    o.setAttribute('aria-label', paints[i])
    o.disabled = choice === 6
    o.classList.toggle('active', choice !== 6 && i === paint)
  })
}
function leaveCars(take) {
  const { choice, paint, origin } = workshop
  workshop = null
  if (take) {
    save.model = choice
    if (choice !== 6) save.ride = paint
    flush()
    if (mode === 'conflict') return
  }
  if (origin === 'title') {
    if (!take) return menu()
    side = null
    replaying = null
    state = null
    roaming = 'drive'
    return launch()
  }
  if (origin === 'pause') return take ? resume() : pause()
  return garage()
}
let swing = null
el('city').addEventListener('pointerdown', (e) => {
  if (
    mode !== 'play' ||
    !(state?.car || state?.frequency || state?.metro || state?.underground || state?.ridge)
  )
    return
  el('city').setPointerCapture(e.pointerId)
  swing = {
    state,
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    yaw: state.car ? state.orbit || 0 : state.view,
    pitch: state.polar || 0,
  }
  state.dragView = true
})
el('city').addEventListener('pointermove', (e) => {
  if (!swing || swing.id !== e.pointerId || swing.state !== state || mode !== 'play') return
  if (!state.car) {
    state.view = swing.yaw - (e.clientX - swing.x) * 0.0075
    return
  }
  state.orbit = swing.yaw + (e.clientX - swing.x) * 0.011
  state.polar = Math.max(-1.09, Math.min(2.74, swing.pitch + (e.clientY - swing.y) * 0.012))
})
el('city').addEventListener('lostpointercapture', (e) => {
  if (swing?.id === e.pointerId) {
    swing.state.dragView = false
    swing.state.returnView = 1.25
    swing = null
  }
})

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
      row('cars', 'Change car', models[save.model]) +
      row('paint', 'Car color', save.model === 6 ? 'Fleet white' : paints[save.ride], save.model === 6) +
      back(),
    'still',
    true,
    pos,
  )
}
function brief() {
  if (isEnd() && !side && !replaying) return ending()
  const { job, step, beat } = context(inPlay(), side)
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
      primary(
        'launch',
        replaying ? 'Replay chapter' : step || (side || save).mark ? 'Resume stage' : 'Play',
      ) +
      (replaying
        ? back('journal', 'Chapters')
        : row('garage', 'Crew & garage', founders[save.hero] + '   /   ' + currency(save.coins)) +
          back(side ? 'jobs' : 'title')),
    'over air-brief',
  )
  shot(
    screen,
    job.id === 1 && step === 0 ? 'cafe' : ['river', 'civic', 'wheel', 'midnight'][job.act] || 'bridge',
    options,
    true,
  )
  if (step === 0) sound.say(briefer(job.contact), job.brief)
}
function ending() {
  panel(
    'ending',
    'Story complete   /   44 of 44',
    'Momo is home',
    '<p>' +
      story.at(-1).wrap +
      '</p><p>' +
      homecoming +
      '</p>' +
      line('Time in play', duration(save.time)) +
      line('Best combo', save.bestCombo + '×') +
      line('Blocks won', save.turf.length) +
      line('Calling cards', save.cards.length + ' / 75') +
      line('Side jobs', Object.keys(save.scores).length + ' / 40') +
      primary('roam', 'Ride with Momo') +
      row('credits', 'Credits', 'Cast & crew') +
      row('journal', 'Chapters', 'Replay') +
      row('jobs', 'Side jobs') +
      back('title', 'Title screen'),
    'over act act3',
  )
  sound.tell([
    ['Narrator', story.at(-1).wrap],
    ['Narrator', homecoming],
  ])
}
// Gameplay continues to use the same storage, conflict guard, bindings and renderer.
let tour = null,
  exhibition = null,
  sparReady = false
function nightMenu(reset = false, pos = 4) {
  if (mode === 'play' || mode === 'pause') flush()
  if (mode === 'conflict') return
  const id = ++version
  replaying = side = state = null
  expedition = false
  roaming = false
  sparReady = false
  const history = save.fights || recordDefault()
  if (reset || !tour) tour = { round: history.step + 1, hero: save.hero, mode: 'ladder', carry: null }
  else {
    tour.round = history.step + 1
    tour.carry = null
  }
  const i = tour.hero,
    head = rivals[tour.round - 1]
  const players = founders
    .map((name, n) => btn('player-' + n, name, 'actbtn ' + (i === n ? 'on' : '')))
    .join('')
  const strength = ['Builds Hype faster', 'Fast footwork', 'Heavy hits', 'Pulse and roll'][i]
  panel(
    'fightcard',
    'Philadelphia   /   ' + rings[Math.floor((tour.round - 1) / 2)],
    'Fight Night',
    '<div class="tabs roster">' +
      players +
      '</div>' +
      sub(founders[i] + '   /   ' + strength) +
      primary(
        'bout-ladder',
        history.cleared === 63 ? 'Fight the champion' : 'Round ' + tour.round + ' · ' + head,
      ) +
      wide(
        row('bout-survival', 'Survival', 'Best ' + history.survival) +
          row('bout-practice', 'Practice', 'Free play'),
      ) +
      row('fightguide', 'Moves & combos', 'How to fight') +
      (history.step ? row('fightlist', 'Choose a round', history.wins + ' wins') : '') +
      '<p class="tiny">Record ' +
      history.high.toLocaleString('en-US') +
      ' pts   /   Best chain ' +
      history.chain +
      '</p>' +
      back('title', 'Main menu'),
    'over air-talk fightcard',
    false,
    pos,
  )
  stageFight(id, i)
}
async function stageFight(id, hero) {
  try {
    const { World } = await import('./world.js')
    if (id !== version) return
    if (!world) {
      world = new World(el('city'))
      world.size(options.small)
    }
    const bout = beginFight(start(fresh(), null, true), 'ladder', tour.round, hero)
    bout.arena.preview = true
    bout.arena.phase = 'fight'
    bout.arena.count = 0
    bout.foes = bout.foes.slice(0, 1)
    bout.p.x = bout.origin.x - 0.76
    bout.foes[0].x = bout.origin.x + 0.79
    bout.foes[0].yaw = -1.04
    bout.p.yaw = 1
    await world.load(bout, () => id === version)
    if (id !== version) return
    exhibition = bout
    sparReady = true
  } catch (error) {
    if (id === version) toast('Arena preview unavailable. Select a match to try again.')
    console.warn(error.message)
  }
}
function fightGuide() {
  const c = input.pad
    ? ['X', 'Y', 'RB', 'B', 'A', 'RT']
    : input.touch
      ? ['Light', 'Heavy', 'Block', 'Dodge', 'Jump', 'Momo']
      : ['J', 'K', 'L', 'X', 'Space', 'F']
  const [light, heavy, guard, slip, jump, team] = c
  const sequence = (...keys) => keys.map((k) => '<kbd>' + k + '</kbd>').join(' ')
  panel(
    'fightguide',
    'Fight Night   /   Training',
    'Moves & combos',
    '<p>Use the stick or movement keys to pick a rival. Time the next input as a hit lands. Hold light for an automatic string.</p>' +
      line('Jab, cross, hook, kick', sequence(light, light, light, light)) +
      line('Launch into an air kick', sequence(light, light, heavy, light)) +
      line('Meteor drop', sequence(jump, heavy)) +
      line('Rush', sequence(slip, light)) +
      line('Perfect parry', sequence(guard) + ' just before impact') +
      line('Counter after a parry', sequence(light)) +
      line('Momo overdrive', sequence(team) + ' at 100%') +
      tinyGuide() +
      back('fightback', 'Back'),
    'still air-book fight-guide',
  )
}
function tinyGuide() {
  return '<p class="tiny">Heavy breaks a guard. Jump the amber sweep or dodge through a rush. A perfect slip gives you a free counter. In Survival your health carries over with a small recovery between waves.</p>'
}
function boutList() {
  panel(
    'fightlist',
    'Fight Night   /   Circuit',
    'Choose a round',
    rivals
      .map((r, i) =>
        row(
          'round-' + (i + 1),
          fmt(i + 1) + ' · ' + r,
          save.fights?.cleared & (1 << i) ? 'Cleared' : rings[Math.floor(i / 2)],
          i > (save.fights?.step || 0),
        ),
      )
      .join('') + back('fighthome', 'Back'),
    'still air-book',
  )
}
function boutLaunch(type, round, carry = null) {
  if (!tour || !['ladder', 'survival', 'practice'].includes(type)) return
  if (type === 'ladder' && (!Number.isInteger(round) || round < 1 || round > 1 + (save.fights?.step || 0)))
    return
  Object.assign(tour, { mode: type, round, carry })
  exhibition = null
  sparReady = false
  state = null
  roaming = 'arena'
  side = replaying = null
  return launch()
}
function boutPause() {
  const a = state.arena
  panel(
    'pause',
    'Fight Night   /   ' + a.title,
    'Time out',
    sub(a.rival) +
      primary('resume', 'Resume fight') +
      row('fightguide', 'Moves & combos', 'How to fight') +
      row('rematch', 'Restart round') +
      row('settings', 'Options', 'Controls') +
      row('fighthome', 'Choose fighter') +
      back('title', 'Main menu'),
    'over air-book',
  )
}
function boutResult(s) {
  const a = s.arena,
    survive = a.mode === 'survival'
  const victory = a.won && a.round === 6 && !survive
  const rank = victory ? 'Champion' : a.won ? 'Victory' : a.timeOut ? 'Time up' : 'Knockout'
  panel(
    'boutresult',
    a.title + '   /   ' + (survive ? 'Wave ' : 'Round ') + a.round,
    rank,
    sub(a.score.toLocaleString('en-US') + ' points' + (a.payout ? '   /   +$' + a.payout : '')) +
      line('Best chain', a.chain) +
      line('Air hits', a.air) +
      line('Perfect parries', a.parries) +
      (a.won
        ? '<p>' + (victory ? announcer.champion : survive ? announcer.rest : fightTips[a.round]) + '</p>'
        : '<p>' + fightTips[(a.round - 1) % fightTips.length] + '</p>') +
      (a.won && !victory
        ? primary('continuefight', survive ? 'Next wave' : 'Next round')
        : primary(victory ? 'bout-survival' : 'rematch', victory ? 'Enter survival' : 'Rematch')) +
      row('fighthome', 'Fight Night', 'Choose fighter') +
      back('title', 'Main menu'),
    'over air-book',
  )
  if (victory) shot(screen, 'champion', options)
  sound.say(
    'Announcer',
    victory
      ? announcer.champion
      : a.won && survive
        ? announcer.rest
        : fightTips[a.won ? a.round : (a.round - 1) % fightTips.length],
  )
}

let encounter = null,
  belowDoor = 0,
  expedition = false,
  transferLine = ''
function airPanel(...parts) {
  panel('air', ...parts)
}
function showBook() {
  airPanel(...logPage(state))
}
function showTrade(tab = 'jobs') {
  const d = encounter.d
  airPanel(
    neighborhoods[d] + '  /  Market & workshop',
    marketNames[d],
    marketPanel(save, d, tab) + back('air-leave', 'Back to street'),
    'still air-book air-market',
  )
}
function tunePanel(hint = false) {
  const spec = tuningPage(state, encounter, hint)
  spec[2] += back('air-leave', 'Back to street')
  airPanel(...spec)
}
function showEncounter() {
  const s = state,
    q = s.encounter
  encounter = q
  s.encounter = null
  s.inspect = q
  s.inspectTime = 0
  const d = q.d,
    f = save.frequency
  if (q.kind === 'runner') {
    sound.fx('talk')
    airPanel(...runnerPanel(s, q))
    const line = runnerLine(s, q)
    if (line) sound.say(q.name, line)
  } else if (q.kind === 'shop') {
    f.met[d] = true
    sound.fx('talk')
    airPanel(...conversation(s, q))
    sound.say(names[d], lineFor(s, d))
  } else if (q.kind === 'relay') tunePanel()
  else {
    if (!f.tapes[d]) {
      f.tapes[d] = true
      grant(s, 50)
      standing(f, 1, 5)
      save.coins += 40
      sound.fx('chapter')
    }
    s.track = 'story'
    airPanel(...tapePage(s, d))
    sound.tell([['Narrator', tapeLines[d]], ...(f.tapes.every(Boolean) ? [['Narrator', archive[1]]] : [])])
  }
  flush()
}
function districtAction(id) {
  const s = state,
    f = save.frequency
  if (!s?.frequency || !f) return
  const [command, val] = id.split('-')
  const i = Number(val),
    q = encounter,
    battle = s.roamMode === 'fight'
  const d = q?.d
  const finish = () => {
    fieldTick(s, 0)
    flush()
    if (mode !== 'conflict') resume()
  }
  if (command === 'post' && q?.kind === 'relay') {
    return airPanel(
      'Air mail  /  ' + neighborhoods[d],
      'Ride the wind',
      '<p>Hold jump and move forward. Fly through each ring to refill Momo’s battery. Carry all three letters to the red postbox.</p>' +
        sub('Best · ' + mailScore(save, d)) +
        primary('air-fly', 'Fly the route') +
        row('air-practice', 'Practice', 'No clock') +
        back('air-leave', 'Back to street'),
      'over air-talk',
    )
  }
  if ((command === 'fly' || command === 'practice') && q?.kind === 'relay') {
    if (s.errand) return toast('Finish the courier job first.')
    const msg = startFlight(s, d, command === 'fly')
    if (s.mail) finish()
    plus(msg)
    const said = msg.split(' • ')
    if (s.mail && said.length === 2) sound.say(...said, { radio: true })
    return
  }
  if (command === 'quitmail' && s.mail) {
    s.mail = null
    s.track = 'story'
    s.p.lift = 100
    s.roamTimer = 2
    return finish()
  }
  if (command === 'relay' && hubs[i]) {
    s.track = 'custom'
    s.customPin = hubs[i].relay
    return finish()
  }
  if (command === 'log') return showBook()
  if (command === 'ending' && f.ending) return showOutcome(4)
  if (command === 'leave') return finish()
  if (command === 'station' && !battle && !s.errand && !s.mail)
    return airPanel(...transitPage(s, Number.isInteger(i) ? i : d))
  if (command === 'market' && q?.kind === 'shop')
    return showTrade(d === 2 && save.frequency.act === 2 && save.frequency.power[d] ? 'craft' : 'jobs')
  if (command === 'talk' && q?.kind === 'shop') return airPanel(...conversation(s, q))
  if (command === 'offer' && q?.kind === 'shop' && canSign(save, d) && [0, 1, 2].includes(i))
    return airPanel(...confirmSide(s, q, i))
  if (command === 'sign' && q?.kind === 'shop' && chooseSide(s, d, i)) {
    events(s)
    flush()
    if (mode !== 'conflict') showOutcome(d)
    return
  }
  if (q?.kind === 'relay' && ['rotate', 'hint', 'reset'].includes(command) && !f.power[d]) {
    if (command === 'reset') f.dials[d] = startRelay(d)
    if (command === 'rotate' && [0, 1, 2].includes(i)) {
      if (tune(s, d, i)) s.track = 'story'
      events(s)
    }
    tunePanel(command === 'hint')
    if (input.pad && !f.power[d] && command === 'rotate') select(i)
    flush()
    return
  }
  if (command === 'ride' && !battle && hubs[i] && (f.found[i] || i === f.act)) {
    arrive(s, i)
    s.track = marketTarget(save) === i ? 'cargo' : 'story'
    sound.fx('gate')
    plus(neighborhoods[i] + ' · ' + marketNames[i])
    finish()
    return
  }
  if (command === 'below' && hubs[i] && !battle) {
    belowDoor = i
    return changeZone('below')
  }
  if ((command === 'trail' || command === 'metro') && !battle) return changeZone(command)
  if (command === 'skill' && [0, 1, 2].includes(i) && skillPoints(f) > 0 && f.skills[i] < 3) {
    f.skills[i]++
    sound.fx('craft')
    flush()
    if (mode !== 'conflict') showBook()
    return
  }
  if (command === 'pin' && hubs[i]) {
    s.track = 'custom'
    s.customPin = s.residents[i]
    finish()
    return
  }
  if (command === 'turf' && !battle && s.eventsAt.length) {
    s.track = 'custom'
    s.customPin = [...s.eventsAt].sort((a, b) => dist(a, s.p) - dist(b, s.p))[0]
    finish()
    return
  }
  if (['tape', 'story', 'cargo'].includes(command)) {
    s.track = command
    finish()
  }
}
function tradeAction(cmd) {
  if (mode !== 'air' || !state?.frequency || encounter?.kind !== 'shop') return
  const m = save.frequency.market,
    d = encounter.d
  const total = () => Object.values(m.mods).reduce((a, b) => a + b, 0)
  const owned = m.owned[d],
    runs = m.runs,
    ranks = total()
  const response = marketAction(save, d, cmd)
  if (m.runs > runs || m.owned[d] > owned || total() > ranks) {
    grant(state, m.runs > runs ? 65 : m.owned[d] > owned ? 80 : 45)
    sound.fx('craft')
  }
  state.track = m.freight ? 'cargo' : 'story'
  flush()
  if (mode === 'conflict') return
  showTrade(response.tab)
  if (response.message) toast(response.message)
}
function showOutcome(d) {
  airPanel(...report(state, d))
  if (d === 4) shot(screen, save.frequency.ending, options)
  else shot(screen, ['civic', 'bridge', 'wheel', 'midnight'][d], options)
  const side = save.frequency.choices[d]
  const lines = [[d === 4 ? 'Narrator' : names[d], effects[d][side]]]
  if (d === 4) lines.push(['Narrator', archive[Number(save.frequency.tapes.every(Boolean))]])
  sound.tell(lines)
  if (d === 4 && options.music) sound.theme(endings[side])
}
function changeZone(zone) {
  flush()
  if (mode === 'conflict') return
  state = null
  encounter = null
  side = null
  replaying = null
  expedition = true
  roaming = zone
  launch()
}
function backFromTrip() {
  if (!save.frequency) return menu()
  const f = save.frequency,
    metro = !!state?.metro
  const idx = metro ? 1 : 0
  if (state?.underground) {
    transferLine = state.underground.receipt || 'Back above ground'
  } else if (!f.claims[idx] && (metro ? save.visits.length : save.lookouts.length)) {
    f.claims[idx] = true
    f.market.stock = f.market.stock.map((n) => Math.min(999999, n + 2))
    grant(state, 75)
    transferLine = 'Signal received · +75 XP and +2 of each material'
  }
  changeZone('adventure')
}
function undergroundPause() {
  return panel(
    'pause',
    'Radio Underground',
    state.job.name,
    '<p>Follow the amber signals. Use the plates in order. Pulse to push a battery, stun sentries and reveal hidden reels. Hold jump to hover.</p>' +
      tinyHelp() +
      primary('resume', 'Resume') +
      row('returnworld', 'Back to the city', 'Leave tunnels') +
      row('settings', 'Options', 'Controls') +
      back('title', 'Title screen'),
    'still air-book',
  )
}
function tinyHelp() {
  return (
    '<p class="tiny">' +
    (input.pad
      ? 'LB · Use  /  X · Pulse  /  A · Hover'
      : input.touch
        ? 'Use the stick, pulse and jump controls.'
        : 'E · Use  /  J · Pulse  /  R · Checkpoint') +
    '</p>'
  )
}
function districtPause() {
  return panel(
    'pause',
    neighborhoods[districtOf(state.p)] + '  /  The Last Frequency',
    'Paused',
    sub(state.field.task) +
      '<p class="tiny">Meet shopkeepers, restore radio relays and decide who controls the air.</p>' +
      primary('resume', 'Resume') +
      (state.errand ? row('runner-cancel', 'End courier job', 'No payout') : '') +
      (state.mail ? row('air-quitmail', 'End air route', 'Keep exploring') : '') +
      row('air-log', 'City log & skills', skillPoints(save.frequency) + ' points') +
      wide(
        row('map', 'Map & transit', 'M') +
          row('garage', 'Crew & garage', currency(save.coins)) +
          row('viewer', 'View crew', 'V') +
          row('settings', 'Options', 'Controls'),
      ) +
      '<p class="tiny">' +
      (input.pad
        ? 'LB · Interact   /   Y · Switch to Momo'
        : input.touch
          ? 'Tap the action near a shop or relay. Switch to Momo to soar.'
          : 'E · Interact or drive   /   G · Switch to Momo   /   M · Map') +
      '<br>Hold jump as Momo to fly. Pulse to scan the street.</p>' +
      back('title', 'Title screen'),
    'over air-book',
  )
}

function pause() {
  if (!state || state.result) return
  flush()
  if (mode === 'conflict') return
  if (state.arena) return boutPause()
  if (state.underground) return undergroundPause()
  if (state.frequency) return districtPause()
  panel(
    'pause',
    jobID(state.job) + '   /   ' + state.job.name,
    'Paused',
    sub(state.beat.title) +
      '<p>' +
      (state.metro
        ? 'Tap the compass map to travel or start a three-stop courier run. Land on a street to drive.'
        : state.ridge
          ? 'Hold jump as you fall to glide downhill. Follow the gold ring.'
          : state.roam
            ? 'Take a car, collect cream cards or enter a red turf circle on foot.'
            : modes[state.k][1]) +
      '</p>' +
      primary('resume', 'Resume') +
      (expedition ? row('returnworld', 'Return to the city', 'The Last Frequency') : '') +
      (state.car && !replaying && state.k !== 'L' ? row('cars', 'Change car', models[save.model]) : '') +
      (state.roam === true && isEnd() && !state.car
        ? row('momo', state.hero === 3 ? 'Tag a founder' : 'Play as Momo', 'Free ride')
        : '') +
      wide(
        (state.metro
          ? row('weather', 'Sky & weather', ['Daylight', 'Sunset', 'Night rain'][options.weather])
          : '') +
          row('map', state.metro ? 'Places & circuits' : 'Map', 'M', isPuzzle(state.k)) +
          (state.roam && !state.metro ? row('metro', 'Explore Philly', 'Region') : '') +
          (state.roam && state.roam !== 'trail' ? row('trail', 'Skyline Trail', 'Glide') : '') +
          (replaying ? '' : row('garage', 'Crew & garage', currency(save.coins))) +
          row('viewer', 'View crew', 'V') +
          row('retry', 'Retry', 'Checkpoint') +
          row('settings', 'Options', 'Controls'),
      ) +
      '<p class="tiny">' +
      (replaying
        ? 'Replay · Main checkpoint protected'
        : storage
          ? side
            ? 'Side job checkpoint saved'
            : roaming
              ? state.metro || state.ridge
                ? 'Exploration and earnings saved'
                : 'Cards and cash saved'
              : 'Saved through the last checkpoint'
          : 'Local saving unavailable') +
      '   /   ' +
      duration(save.time) +
      '</p>' +
      back('title', 'Title screen'),
    'over',
  )
}
async function travelHere() {
  const s = state,
    destination = s.selection
  if (!destination || !s.metro) return
  const id = ++version
  panel(
    'loading',
    'Philadelphia',
    'Finding a street',
    '<p>Loading nearby buildings and roads…</p>' + back('title', 'Cancel'),
    'over',
  )
  try {
    await world.philly.arrive(s, destination, () => id === version)
    if (id !== version) return
    s.courier = null
    s.run = null
    s.pin = null
    s.destination = destination
    resume()
    plus(destination.name + ' · ' + s.street)
  } catch (e) {
    if (id !== version) return
    showMap()
    toast('Could not reach that point. Try a nearby town or check your connection.', 4500)
  }
}
function showMap() {
  if (state?.arena) return pause()
  if (!state || isPuzzle(state.k)) return
  if (state.underground) return pause()
  if (state.frequency) {
    airPanel(...airMap(state))
    drawMap(el('map').getContext('2d'), state, 330, 330, 646, true)
    el('map').onclick = (e) => {
      if (!checkVersion()) return
      const b = e.currentTarget.getBoundingClientRect()
      cityPin(
        state,
        (((e.clientX - b.x) * 660) / b.width - 7) / 646,
        (((e.clientY - b.y) * 660) / b.height - 7) / 646,
      )
      state.track = 'custom'
      state.customPin = state.pin
      fieldTick(state, 0)
      resume()
    }
    return
  }
  if (state.metro || state.ridge) {
    flush()
    if (mode === 'conflict') return
    const region = state.metro
    panel(
      'map',
      region
        ? save.visits.length + ' / 614 places   ·   ' + save.deliveries + ' circuits'
        : state.roam
          ? save.lookouts.length + ' / 12 signals'
          : 'The overlook',
      region ? 'Greater Philadelphia' : 'Skyline Trail',
      surveyBody(state, btn, row, primary),
      'still' + (region ? ' atlas' : ''),
      region,
    )
    connectSurvey(state)
    return
  }
  panel(
    'map',
    state.walls ? 'Night shift' : 'Philadelphia',
    state.walls ? 'Vent map' : 'City map',
    '<canvas id="map" width="660" height="660"></canvas><p class="tiny">Gold · route &nbsp; / &nbsp; Blue · you &nbsp; / &nbsp; Red · rivals &nbsp; / &nbsp; Cream · cards</p>' +
      (state.roam
        ? '<p class="tiny">Tap an intersection to mark it. ' +
          save.liberated.length +
          ' of 15 blocks are safe.</p>'
        : '') +
      primary('resume', 'Back to play') +
      (state.roam
        ? row('route', 'Track nearest block', 'Waypoint') +
          row('collect', 'Find a card', 'Waypoint') +
          (state.pin ? row('unpin', 'Clear waypoint') : '')
        : ''),
  )
  drawMap(el('map').getContext('2d'), state, 330, 330, 646, true)
  if (state.roam)
    el('map').onclick = (e) => {
      const box = e.currentTarget.getBoundingClientRect()
      cityPin(
        state,
        (((e.clientX - box.left) * 660) / box.width - 7) / 646,
        (((e.clientY - box.top) * 660) / box.height - 7) / 646,
      )
      resume()
    }
}
function results() {
  const s = state
  auto = 0
  if (s.result !== 'won') {
    panel(
      'results',
      s.job.name + '   /   ' + s.beat.title,
      'Out of office',
      '<p>' +
        s.result +
        '</p>' +
        primary('retry', s.roam ? 'Back to the block' : 'Retry checkpoint') +
        (!s.roam && ((s.side || inPlay()).tries >= 3 || inPlay().lighter)
          ? sub('Lighter load active on retry')
          : '') +
        row('settings', 'Options', 'Difficulty & controls') +
        back('title', 'Title screen'),
      'over',
    )
    return
  }
  if (s.complete && replaying) {
    replaying = null
    setTimeout(() => sound.say('Narrator', s.job.wrap))
    return panel(
      'replayed',
      'Chapter replay',
      'Chapter clear',
      '<p>' +
        s.job.wrap +
        '</p>' +
        line('Time', clock(s.finishedTime)) +
        primary('journal', 'Chapters') +
        back('title', 'Main menu'),
      'over',
    )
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
        medalRow(s) +
        line('Time', clock(s.finishedTime)) +
        line('Reputation', save.rep) +
        go +
        row('garage', 'Crew & garage', currency(save.coins)) +
        back('title', 'Title screen'),
      'over',
    )
    sound.say('Narrator', s.job.wrap)
  } else {
    const timed = options.autoNext && !options.still
    panel(
      'results',
      'Stage ' + (s.step + 1) + ' of ' + s.job.steps.length + '   /   +' + currency(s.payout),
      'Stage clear',
      sub(s.job.name + '   /   ' + clock(s.elapsed + s.t)) +
        medalRow(s) +
        callout(next.title, modes[next.kind][1]) +
        primary('launch', 'Continue') +
        (timed
          ? '<div class="autotrack"><div id="autobar"></div></div>' + btn('wait', 'Pause countdown', 'wait')
          : '') +
        (replaying ? '' : row('garage', 'Crew & garage', currency(save.coins))) +
        back('title', 'Title screen'),
      'over transition',
    )
    if (timed) auto = 6
  }
}

function onSize() {
  resize()
  world?.size(options.small)
  if (mode !== 'showroom' && mode !== 'viewer' && state && state === world?.s && !isPuzzle(state.k))
    world.draw(state, 0, options)
}
function resume() {
  sound.cast.stop()
  clearShot(screen)
  if (state?.frequency) {
    state.inspect = null
    state.encounter = null
    state.nextField = 0
    fieldTick(state, 0)
  }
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
let finishTrip = null
function beginTrip() {
  const video = shot(screen, 'bridge', options)
  if (!video) return
  const panel = screen.querySelector('.panel')
  panel.querySelector('p').textContent = premise
  sound.say('Narrator', premise)
  panel.insertAdjacentHTML('beforeend', btn('skiparrival', 'Skip intro', 'back'))
  return new Promise((resolve) => {
    const fallback = setTimeout(() => finish(), 9500)
    const finish = () => {
      clearTimeout(fallback)
      if (finishTrip === finish) finishTrip = null
      panel.querySelector('[data-do="skiparrival"]')?.remove()
      resolve()
    }
    finishTrip = finish
    video.addEventListener('ended', finish, { once: true })
    video.addEventListener('error', finish, { once: true })
    video.play().catch(finish)
  })
}
async function launch() {
  const id = ++version
  const openingTrip =
    roaming === 'adventure' && !save.frequency && mode === 'title' && location.hash !== '#world'
  panel(
    'loading',
    'Agency Wars',
    openingTrip ? 'The Last Frequency' : 'Rolling out',
    '<p>Entering ' +
      (roaming === 'arena'
        ? 'Fight Night'
        : roaming === 'adventure'
          ? 'The Last Frequency'
          : roaming === 'below'
            ? 'Radio Underground'
            : roaming === 'trail'
              ? 'Skyline Trail'
              : roaming
                ? 'Philadelphia'
                : context(inPlay(), side).job.name) +
      '…</p><progress aria-label="Loading game" id="loading-progress"></progress>' +
      back('title', 'Cancel'),
    'over rolling',
  )
  const arrival = openingTrip ? beginTrip() : null
  el('activity').hidden = true
  el('activity').innerHTML = ''
  el('overlay').getContext('2d').clearRect(0, 0, innerWidth, innerHeight)
  clearTimeout(plusTimer)
  el('plus').textContent = ''
  el('radio').hidden = true
  try {
    const adventure = roaming === 'adventure',
      below = roaming === 'below'
    // Cancel, connection failures and tab conflicts cannot consume an empty slot.
    const provisional = adventure || below || roaming === 'arena'
    const s = start(provisional ? structuredClone(save) : inPlay(), side, adventure || below || roaming)
    if (roaming === 'arena') beginFight(s, tour.mode, tour.round, tour.hero, tour.carry)
    if (adventure) startFrequency(s)
    if (below) enterBelow(s, belowDoor)
    s.routeAssist = options.turnHelp
    if (!isPuzzle(s.k)) {
      const { World } = await import('./world.js')
      await document.fonts.load('60px Label')
      if (id !== version) return
      if (!world) {
        world = new World(el('city'))
        world.size(options.small)
      }
      await world.load(
        s,
        () => id === version,
        (count, total) => {
          const loader = el('loading-progress')
          if (loader) {
            loader.max = total
            loader.value = count
          }
        },
      )
    }
    if (id !== version) return
    if (arrival) await arrival
    if (id !== version || !checkVersion()) return
    if (provisional) save = s.save
    state = s
    resume()
    flush()
    if (s.arena) return
    if (s.frequency) {
      plus(
        transferLine ||
          (input.touch
            ? 'Walk to the gold signal'
            : input.pad
              ? 'Move to the signal · LB to interact'
              : 'WASD · Move    E · Interact    M · Map'),
      )
      transferLine = ''
    } else if (s.underground) plus('Follow the signal · Pulse to scan')
    else if (s.startDriving)
      plus(input.touch ? 'Hold Gas · Drag to look' : 'W · Accelerate   /   Drag to look')
    else if (s.metro) plus(input.touch ? 'Tap map to travel' : 'M · Travel and circuits   /   G · Land')
    else if (s.ridge && s.roam)
      plus(
        s.save.lookouts.length === 12
          ? 'All signals found · Hold jump to glide'
          : 'Find all 12 signals · Hold jump to glide',
      )
    else if (s.roam) plus('Find a car · Red zones start fights')
    if (s.walls) plus(s.k === 'U' ? 'Pulse near the gold bot' : 'Follow the gold dot')
    if (s.k === 'E') plus('Boost past the gray cars')
    if (s.assisted && !s.roam) toast('Lighter load')
    if (s.step === 0 && !side && !roaming && s.k !== 'J' && s.k !== 'P')
      broadcast(s.job.contact, s.ridge ? trailhead : radio[s.job.id - 1])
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
let actorRequest = 0
async function chooseFounder(i, from) {
  if (!Number.isInteger(i) || i < 0 || i > 2) return
  const ticket = ++actorRequest
  const at = version,
    original = mode,
    s = state,
    local = inPlay()
  const showing = from === 'viewer' && fromGame
  if (s && world && (from === 'garage' || showing || from === 'shortcut')) {
    try {
      await world.prepareActor(i)
    } catch {
      if (ticket === actorRequest && mode === original && at === version)
        toast('That crew member did not load. Try again.')
      return
    }
  }
  if (
    ticket !== actorRequest ||
    at !== version ||
    mode !== original ||
    s !== state ||
    local !== inPlay() ||
    !checkVersion()
  )
    return
  if (from === 'shortcut' && (s.hero === 3 || s.arena || s.underground)) return
  if (from === 'viewer' && model.index !== i) return
  local.hero = i
  if (s && s.hero !== 3 && (from !== 'viewer' || showing)) s.hero = i
  flush()
  if (mode === 'conflict') return
  if (from === 'shortcut') return plus(founders[i])
  if (from === 'garage') return garage(i)
  return showing ? resume() : menu()
}
function command(id) {
  if (navigator.userActivation?.hasBeenActive !== false) {
    sound.wake()
    backing()
  }
  sound.fx('select')
  const [action, value] = id.split('-'),
    n = Number(value)
  if (action === 'skiparrival') {
    sound.cast.stop()
    return finishTrip?.()
  }
  if (action === 'adopt') return adopt()
  if (action !== 'export' && !checkVersion()) return
  if (action === 'fight') return nightMenu(true)
  if (action === 'player' && mode === 'fightcard' && founders[n]) {
    tour.hero = n
    return nightMenu(false, n)
  }
  if (action === 'fighthome') return nightMenu()
  if (action === 'fightlist') return boutList()
  if (action === 'fightguide') return fightGuide()
  if (action === 'fightback') return state?.arena ? pause() : nightMenu()
  if (action === 'round') return boutLaunch('ladder', n)
  if (action === 'bout') return boutLaunch(value, value === 'ladder' ? tour.round : 1)
  if (action === 'rematch' && state?.arena) return boutLaunch(tour.mode, tour.round, tour.carry)
  if (action === 'continuefight' && state?.arena?.won) {
    const carry = {
      score: state.arena.score,
      health:
        tour.mode === 'survival'
          ? Math.min(110 + save.parts[0] * 14, Math.ceil(state.p.health + 28))
          : undefined,
      hype: Math.min(100, state.p.hype + 18),
    }
    return boutLaunch(tour.mode, tour.round + 1, carry)
  }
  if (action === 'returnworld' && expedition) return backFromTrip()
  if (action === 'runner' && state?.frequency) {
    const q = state.errand && value === 'cancel' ? state.runners[state.errand.d] : encounter
    if (q?.kind !== 'runner') return
    const message = runnerAction(state, q, id.slice(7))
    flush()
    if (mode !== 'conflict') {
      resume()
      if (message) plus(message)
    }
    return
  }
  if (action === 'air') return districtAction(id.slice(4))
  if (action === 'trade') return tradeAction(id.slice(6))
  if (action === 'title') {
    flush()
    menu()
  }
  if (action === 'skip') return finishReel()
  if (action === 'wait') {
    auto = 0
    el('autobar')?.parentElement.remove()
    screen.querySelector('.wait')?.remove()
    return
  }
  if (action === 'credits') return creditsPage()
  if (action === 'journal') {
    replaying = null
    side = null
    state = null
    roaming = false
    return journal()
  }
  if (action === 'act') return journal(n)
  if (action === 'movie' && n <= save.mission && reels[n]) return showReel(n, true)
  if (action === 'repeat' && n < save.mission && story[n]) {
    replaying = { ...structuredClone(save), step: 0, mark: null, tries: 0, mission: n, clock: 0 }
    side = null
    roaming = false
    return brief()
  }
  if (action === 'weather' && state?.metro) {
    options.weather = ((options.weather || 0) + 1) % 3
    store(saveSlotPrefix + '.options', JSON.stringify(options))
    return resume()
  }
  if (action === 'cars') return garageView()
  if (mode === 'showroom' && workshop) {
    if (action === 'leavecars' || action === 'takecar') return leaveCars(action === 'takecar')
    if (action === 'vehicleprev') workshop.choice = (workshop.choice + fleet.length - 1) % fleet.length
    if (action === 'vehiclenext') workshop.choice = (workshop.choice + 1) % fleet.length
    if (action === 'coat') workshop.paint = n
    return showModel()
  }
  if (action === 'drive' || action === 'metro' || action === 'trail') {
    flush()
    if (mode === 'conflict') return
    state = null
    side = null
    replaying = null
    roaming = action
    return launch()
  }
  if (mode === 'map' && state.metro) {
    if (action === 'travel') return travelHere()
    if (action === 'waypoint' && state.selection) {
      state.pin = streetStop(state.selection)
      state.courier = null
      state.run = null
      return resume()
    }
    if (action === 'race') {
      if (state.run) {
        state.run = null
        state.pin = null
        return resume()
      }
      if (!beginRun(state)) {
        toast('Choose a longer street or travel to City Hall.')
        return
      }
      resume()
      plus('Street run · Beat ' + state.run.par + 's for gold')
      return
    }
    if (action === 'circuit' || action === 'unpin') {
      state.run = null
      if (action === 'circuit' && !state.courier) setRoute(state, nearestPlace(state.p))
      else {
        state.pin = null
        state.courier = null
      }
      resume()
      if (state.courier) plus('Three stops · Follow the gold signal')
      return
    }
  }
  if (action === 'momo') return rideMomo()
  if (action === 'route' || action === 'collect' || action === 'unpin') {
    const opts =
      action === 'unpin'
        ? []
        : action === 'route'
          ? [...state.eventsAt]
          : cards.filter((_, i) => !save.cards.includes(i))
    state.pin =
      opts.sort(
        (a, b) => Math.hypot(a.x - state.p.x, a.z - state.p.z) - Math.hypot(b.x - state.p.x, b.z - state.p.z),
      )[0] || null
    if (action !== 'unpin' && !state.pin) toast('You found them all')
    return resume()
  }
  if (action === 'workshop') return location.assign('./momo.html')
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
  if (action === 'usehero' && (!fromGame || state.hero !== 3)) return chooseFounder(model.index, 'viewer')
  if (action === 'zoom') {
    model.close = !model.close
    return viewer()
  }
  if (['cycle', 'nextpose', 'previous'].includes(action)) {
    model.pose =
      moves[(moves.indexOf(model.pose) + (action === 'previous' ? -1 : 1) + moves.length) % moves.length]
    return viewer()
  }
  if (action === 'adventure') return changeZone('adventure')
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
  if (action === 'hero') return chooseFounder(n, 'garage')
  if (action === 'buy') {
    if (buy(save, n)) {
      toast(perks[n][0] + ' upgraded')
      flush()
    }
    garage(point)
  }
  if (action === 'aid' && mode === 'play') tile(state, 0, true)
  if (
    [
      'music',
      'small',
      'still',
      'high',
      'mute',
      'lighter',
      'autoNext',
      'voices',
      'dayMenu',
      'turnHelp',
      'station',
      'scenes',
    ].includes(action)
  ) {
    if (action === 'lighter') {
      inPlay().lighter = !inPlay().lighter
      flush()
    } else {
      const k = action === 'mute' ? 'muted' : action
      options[k] = k === 'station' ? (options.station + 1) % 3 : !options[k]
      if (k === 'turnHelp' && state) state.routeAssist = options.turnHelp
      sound.muted = options.muted
      sound.cast.on = options.voices
      if (action === 'voices') sound.cast.stop()
      store(saveSlotPrefix + '.options', JSON.stringify(options))
      if (action === 'small') onSize()
    }
    if (mode === 'title') menu()
    else settings(point)
  }
}
function onPress(v, lane, pad = false) {
  sound.wake()
  backing()
  if (mode === 'loading' && finishTrip && ['confirm', 'jump'].includes(v)) return finishTrip()
  if (mode === 'showroom') {
    if (v === 'left' || v === 'right') return command(v === 'left' ? 'vehicleprev' : 'vehiclenext')
    if (v === 'action' || v === 'up' || v === 'down')
      return command('coat-' + ((workshop.paint + (v === 'down' ? 3 : 1)) % 4))
    if (v === 'confirm' || v === 'jump') return command('takecar')
    if (v === 'pause' || v === 'dodge') return command('leavecars')
    return
  }
  if (mode === 'film') {
    if (['confirm', 'pause', 'jump', 'dodge'].includes(v)) command('skip')
    return
  }
  if (mode === 'results' && auto && ['pause', 'dodge'].includes(v)) {
    command('wait')
    return
  }
  if (mode === 'results' && auto && ['left', 'right', 'up', 'down'].includes(v)) command('wait')
  if (v === 'crew' && (state?.arena || state?.underground || state?.mail || state?.errand)) return
  if (v === 'crew' && (mode === 'title' || mode === 'play' || mode === 'pause')) return viewer()
  if (mode === 'viewer') {
    if (v === 'pause' || v === 'dodge' || v === 'view' || v === 'crew')
      return command(fromGame ? 'resume' : 'title')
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
      if (mode === 'fightguide') return state?.arena ? pause() : nightMenu()
      if (mode === 'fightlist' || mode === 'boutresult') return nightMenu()
      if (mode === 'conflict') return adopt()
      if (mode === 'pause' || mode === 'map' || mode === 'air') resume()
      else if (mode === 'settings' || mode === 'garage') backToMenu()
      else if (mode === 'slots' || mode === 'help') settings()
      else if (mode !== 'title') menu()
      return
    }
    if (v === 'map' && (mode === 'map' || mode === 'air')) {
      resume()
      return
    }
    if (mode === 'air' && screen.classList.contains('tuning') && ['one', 'two', 'three'].includes(v)) {
      const i = ['one', 'two', 'three'].indexOf(v)
      return screen.querySelector('[data-do="air-rotate-' + i + '"]')?.click()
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
  if (s.arena && s.arena.phase === 'outro') return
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
  if (pad && (s.metro || (s.frequency && s.roamMode !== 'fight')) && v === 'heavy') edge.lift = true
  if (v === 'view') edge.reset = true
  if (v === 'guard') edge.block = true
  if (['one', 'two', 'three'].includes(v) && state.hero !== 3 && !state.arena && !isPuzzle(state.k)) {
    const i = ['one', 'two', 'three'].indexOf(v)
    chooseFounder(i, 'shortcut')
  }
  edge[v] = true
}
function pickDial(e) {
  if (
    mode !== 'air' ||
    encounter?.kind !== 'relay' ||
    !screen.classList.contains('tuning') ||
    e.target !== screen ||
    state.save.frequency.power[encounter.d]
  )
    return -1
  return world.cast.radios[encounter.d].dialAt(
    world.camera,
    e.clientX,
    e.clientY,
    el('city').getBoundingClientRect(),
  )
}
screen.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') screen.style.cursor = pickDial(e) >= 0 ? 'pointer' : ''
})
document.addEventListener('click', (e) => {
  const dial = pickDial(e)
  if (dial >= 0) return command('air-rotate-' + dial)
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
    ;(side || inPlay()).mark = s.checkpoint
    s.checkpoint = null
    flush()
  }
  const contact = s.events.some((e) => e.type === 'impact')
  for (const e of s.events) {
    if (e.type === 'impact' || e.type === 'windup') sound.combat(e)
    else if (!contact || !['hurt', 'block'].includes(e.type)) sound.fx(e.type, e.text)
    if (!isPuzzle(s.k)) world.effect(e)
    if (e.text && ['momo', 'pickup', 'zap'].includes(e.type)) plus(e.text)
    if (e.said) sound.say(...e.said.split(' • '), { radio: true })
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
    const disconnected = wasPad && !input.pad && !navigator.getGamepads?.().some(Boolean)
    wasPad = input.pad
    if (mode === 'play' && disconnected) pause()
    if (mode === 'title') {
      const former = point
      menu()
      select(former, input.pad)
    } else if (mode === 'fightguide') fightGuide()
  }
  if (mode === 'fightcard' && sparReady && exhibition && !document.hidden) {
    const delta = options.still ? 0 : Math.min(0.07, (now - prev) * 0.001)
    exhibition.t += delta
    world.draw(exhibition, delta, options)
  }
  if (mode === 'showroom' && workshop) {
    const dt = Math.min(0.08, (now - prev) * 0.001)
    if (!options.still && !workshop.grab) workshop.rotation += dt * 0.158
    world.studio.draw(world.gl, workshop.choice, workshop.paint, workshop.rotation, dt, options.small)
  }
  if (mode === 'film') filmFrame(Math.min(0.24, (now - prev) / 1000))
  if (mode === 'results') intermission(Math.max(0, Math.min(0.2, (now - prev) / 1000)))
  if (mode === 'viewer' && input.pad) model.rotation += held.x * 0.034
  if (mode === 'viewer' || mode === 'title') display(now)
  if (
    mode === 'air' &&
    state?.inspect &&
    screen.classList.contains('air-talk') &&
    !screen.classList.contains('cinematic') &&
    !document.hidden
  ) {
    const dt = options.still ? 0 : Math.min(0.08, (now - prev) / 1000)
    state.inspectTime += dt
    world.draw(state, dt, options)
  }
  if (mode === 'play') {
    const s = state
    const dt = Math.min(0.18, Math.max(0, (now - prev) * 0.001))
    const k = {
      ...held,
      ...edge,
      action: edge.action,
      dodge: edge.dodge,
      jump: edge.jump,
      jumpHeld: !!(held.jump || edge.jump),
      pressedAttack: !!(edge.hit || edge.heavy || edge.special),
      lift: edge.lift,
      block: edge.block,
      reset: edge.reset,
    }
    edge = {}
    let left = dt
    while (left > 0 && !s.result && !s.encounter && !s.exited) {
      const part = Math.min(1 / 60, left)
      tick(s, part, k)
      k.pressedAttack = k.lift = k.action = k.dodge = k.jump = k.block = k.reset = false
      k.lane = undefined
      left -= part
    }
    events(s)
    if (s.encounter && mode === 'play') showEncounter()
    if (s.exited && mode === 'play') backFromTrip()
    if (mode !== 'play') {
      prev = now
      requestAnimationFrame(loop)
      return
    }
    if (isPuzzle(s.k)) puzzle(s, input)
    else world.draw(s, dt, options)
    hud(s, world, input)
    sound.update(s, options.music, options.station)
    if (now - lastWrite > 6000) {
      flush()
      lastWrite = now
    }
    if (s.result && mode === 'play') {
      settle(s)
      if (replaying && s.result === 'won') {
        const id = stageKey(s)
        // Keep the best stage medal, but never the replay copy's balances or checkpoint.
        if (s.medal > (save.medals[id] || 0) && checkVersion()) {
          save.medals[id] = s.medal
          persistMain()
        }
      } else flush()
      sound.fx(s.result === 'won' ? 'won' : 'miss')
      if (mode === 'play') {
        if (s.arena) boutResult(s)
        else if (s.complete && !side && options.scenes && reels[s.job.id]) showReel(s.job.id)
        else results()
      }
    }
  }
  prev = now
  requestAnimationFrame(loop)
}
addEventListener('resize', onSize)
addEventListener('pagehide', flush)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    cover?.pause()
    sound.leave()
  } else sound.back()
})
el('city').addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  if (mode === 'play') pause()
  toast('Graphics paused · Reload to recover your checkpoint', 8000)
})
function openRoute() {
  menu()
  if (location.hash === '#fight') nightMenu(true)
  if (location.hash === '#arena') {
    tour = { round: 1, hero: save.hero }
    boutLaunch('ladder', 1)
  }
  if (location.hash === '#world') changeZone('adventure')
  if (location.hash === '#garage') garageView()
  if (location.hash === '#drive') command('drive')
  if (location.hash === '#philly' || location.hash === '#trail') {
    roaming = location.hash === '#philly' ? 'metro' : 'trail'
    launch()
  }
  if (['#crew', '#dillon-full', '#dillon', '#mac', '#sean'].includes(location.hash)) {
    viewer()
    if (location.hash !== '#crew') {
      model.group = false
      model.index = location.hash === '#dillon-full' ? 0 : ['#dillon', '#mac', '#sean'].indexOf(location.hash)
      model.close = location.hash !== '#dillon-full'
      viewer()
    }
  }
}
addEventListener('hashchange', () => {
  if (mode === 'conflict') return
  flush()
  if (mode !== 'conflict') openRoute()
})
onSize()
openRoute()
requestAnimationFrame(loop)
