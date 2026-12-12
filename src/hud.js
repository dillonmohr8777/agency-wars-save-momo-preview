import { revs, models } from './fleet.js'
import { drawSurvey, countyLabel } from './atlas-ui.js'
import { ventTrail, ridePath, routeHint } from './navigation.js'
import { clamp, dist, bearing, angle, power, S, EDGE, districtOf } from './city.js'
import { cards, isBattle, isPuzzle, stageText, maxHealth, clockName } from './game.js'
import { districts, founders, modes } from './story.js'
import { labels, padLabels } from './input.js'
export const el = (id) => document.getElementById(id)
const text = (id, v) => {
  if (el(id).textContent !== v) el(id).textContent = v
}
const html = (id, v) => {
  if (el(id).innerHTML !== v) el(id).innerHTML = v
}
const gold = '#ffc345',
  blue = '#4eedff',
  red = '#ff6547',
  ink = '#0d1a2e',
  cream = '#fff3d3'
export const clock = (n) => Math.floor(n / 60) + ':' + (Math.floor(n) % 60).toString().padStart(2, '0')
export const duration = (n) => Math.floor(n / 3600) + 'h ' + Math.floor((n % 3600) / 60) + 'm'
export const fmt = (n) => String(n).padStart(2, '0')
export const jobID = (j) => (j.id >= 100 ? 'Side job' : j.id ? 'Ch. ' + fmt(j.id) : 'Free ride')
export const arrow = '<svg viewBox="0 0 24 24"><path d="M12 0L23 23 12 18 1 23Z"/></svg>'
function circle(c, x, y, r, col) {
  c.fillStyle = col
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
}
export function drawMap(c, s, x, y, w, full) {
  if (s.metro || s.ridge) return drawSurvey(c, s, x, y, w, full)
  const { p, route, idx, target } = s
  const radius = w / 2
  c.save()
  c.translate(x, y)
  c.beginPath()
  if (!full && !s.walls) c.arc(0, 0, radius, 0, Math.PI * 2)
  else c.rect(-radius, -radius, w, w)
  c.fillStyle = ink
  c.fill()
  c.strokeStyle = cream
  c.lineWidth = 3
  c.stroke()
  c.clip()
  const scale = w / (s.walls ? 89 : full ? EDGE + 100 : s.car ? 445 : 185)
  const center = s.walls ? 40 : full ? EDGE / 2 : 0
  const X = (v) => (v - (center || p.x)) * scale,
    Z = (v) => (v - (center || p.z)) * scale
  const rotation = full || s.walls ? 0 : -s.view
  c.rotate(rotation)
  if (s.walls) {
    for (let j = 0; j < 17; j++)
      for (let i = 0; i < 17; i++) {
        if (!s.walls[j][i]) {
          c.fillStyle = '#536882'
          c.fillRect(X(i * 5 - 2.5), Z(j * 5 - 2.5), 5 * scale + 0.3, 5 * scale + 0.3)
        }
      }
    for (const f of s.drones) if (f.disabled <= 0) circle(c, X(f.x), Z(f.z), full ? 4 : 1.5, red)
  } else {
    for (const [i, [label, x1, z1, x2, z2, crew, color]] of districts.entries()) {
      c.fillStyle = color + '4a'
      c.fillRect(X((x1 - 0.5) * S), Z((z1 - 0.5) * S), scale * (x2 - x1 + 1) * S, scale * (z2 - z1 + 1) * S)
    }
    c.lineWidth = Math.max(1, scale * 15)
    c.strokeStyle = '#76869b'
    c.beginPath()
    for (let j = 0; j <= 16; j++) {
      c.moveTo(X(0), Z(j * S))
      c.lineTo(X(EDGE), Z(j * S))
      c.moveTo(X(j * S), Z(0))
      c.lineTo(X(j * S), Z(EDGE))
    }
    c.stroke()
    if (full)
      for (const [i, [label, x1, z1, x2, z2, crew, color]] of districts.entries()) {
        c.font = 'bold ' + Math.round(w / 23) + 'px Label'
        c.textAlign = 'center'
        c.fillStyle = cream
        c.strokeStyle = ink
        c.lineWidth = 5
        const at = [label.toUpperCase(), X((x1 + x2) * 0.5 * S), Z((z1 + z2) * 0.5 * S)]
        c.strokeText(...at)
        c.fillText(...at)
      }
    for (const [i, q] of cards.entries())
      if (!s.save.cards.includes(i)) circle(c, X(q.x), Z(q.z), full ? 2.7 : 2, cream)
    for (const q of s.eventsAt || []) circle(c, X(q.x), Z(q.z), 5, red)
    for (const q of s.parked || []) circle(c, X(q.x), Z(q.z), 4, blue)
    if (route) {
      c.strokeStyle = gold
      c.lineWidth = full ? 4 : 3
      c.beginPath()
      c.moveTo(X(route[idx].x), Z(route[idx].z))
      for (const q of route.slice(idx + 1, full ? route.length : idx + 4)) c.lineTo(X(q.x), Z(q.z))
      c.stroke()
    }
    for (const f of [...s.foes, ...s.rivals]) if (f.hp !== 0) circle(c, X(f.x), Z(f.z), 3.1, red)
  }
  const trail = s.walls && (s.scan > 0 || s.assisted) ? ventTrail(s) : s.pin ? ridePath(s) : null
  if (trail?.length) {
    c.strokeStyle = s.pin ? gold : blue
    c.lineWidth = full ? 5 : 2.4
    c.beginPath()
    for (const q of trail) c.lineTo(X(q.x), Z(q.z))
    c.stroke()
  }
  if (s.pin) circle(c, X(s.pin.x), Z(s.pin.z), full ? 7 : 5, gold)
  if (target) {
    circle(c, X(target.x), Z(target.z), full ? 8 : 4.5, gold)
  }
  c.translate(X(p.x), Z(p.z))
  c.rotate(p.yaw)
  c.beginPath()
  c.moveTo(0, -10)
  c.lineTo(7, 8)
  c.lineTo(0, 4)
  c.lineTo(-7, 8)
  c.closePath()
  c.strokeStyle = ink
  c.lineWidth = 2
  c.stroke()
  c.fillStyle = blue
  c.fill()
  c.restore()
}
export function resize() {
  const a = el('overlay'),
    scale = Math.min(devicePixelRatio, 1.6)
  a.width = innerWidth * scale
  a.height = innerHeight * scale
  a.getContext('2d').scale(scale, scale)
}
function controls(s, pad) {
  const base = s.car
    ? [
        ['W S', 'RT LT', 'Gas / brake'],
        ['A D', 'LS', 'Steer'],
        ['Space', 'A', 'Drift'],
        ['F', 'RB', 'Boost'],
        ['R', 'R3', 'Reset'],
      ]
    : s.walls
      ? [
          ['WASD', 'LS', 'Move'],
          ['J', 'X', 'Pulse / path'],
          ['X', 'B', 'Roll'],
          ['Space', 'A', 'Jump'],
        ]
      : isBattle(s.k) || s.roamMode === 'fight'
        ? [
            ['J', 'X', 'Jab'],
            ['K', 'Y', 'Heavy'],
            ['L', 'RB', 'Guard'],
            ['X', 'B', 'Dodge'],
            ['F', 'RT', 'Hype'],
          ]
        : [
            ['WASD', 'LS', 'Move'],
            ['Shift', 'A', 'Run'],
            ['Space', 'A', 'Jump'],
            ['Q C', 'RS', 'Look'],
          ]
  if (s.ridge) base[2][2] = 'Hold to glide'
  if (s.metro && !s.car) {
    base[2] = ['G', 'Y', s.flying ? 'Land' : 'Fly']
    if (s.flying) {
      base[1][2] = 'Climb / boost'
      base.push(['L', 'RB', 'Lower'])
    }
  }
  if (s.metro) base.push(['M', 'View', 'Places'])
  if (s.roam && !s.ridge && !s.flying) base.push(['E', 'LB', s.car ? 'Exit' : 'Drive'])
  return base.map(([a, b, c]) => '<span><kbd>' + (pad ? b : a) + '</kbd>' + c + '</span>').join('')
}
function buttons(s) {
  let pairs = s.car
    ? [
        ['down', 'Brake'],
        ['jump', 'Drift'],
        ['special', 'Boost'],
        ['reset', 'Reset'],
        ['up', 'Gas'],
      ]
    : s.walls
      ? [
          ['run', 'Run'],
          ['dodge', 'Roll'],
          ['hit', 'Pulse'],
        ]
      : isBattle(s.k) || s.roamMode === 'fight'
        ? [
            ['guard', 'Guard'],
            ['dodge', 'Dodge'],
            ['special', 'Hype'],
            ['heavy', 'Heavy'],
            ['hit', 'Jab'],
          ]
        : [
            ['lookL', 'Left'],
            ['lookR', 'Right'],
            ['jump', 'Jump'],
            ['run', 'Run'],
          ]
  if (s.walls && s.k === 'M') pairs.unshift(['jump', 'Jump'])
  if (s.ridge) pairs[2][1] = 'Glide'
  if (s.metro && !s.car) {
    pairs = s.flying
      ? [
          ['lookL', 'Left'],
          ['lookR', 'Right'],
          ['guard', 'Lower'],
          ['lift', 'Land'],
          ['run', 'Boost'],
        ]
      : [
          ['lookL', 'Left'],
          ['lookR', 'Right'],
          ['jump', 'Jump'],
          ['lift', 'Fly'],
          ['run', 'Run'],
        ]
  }
  if (s.roam && !s.ridge && !s.flying) pairs.unshift(['action', s.car ? 'Exit' : 'Car'])
  return pairs
    .map(
      ([b, v], i) =>
        '<button class="' +
        (i === pairs.length - 1 ? 'primary' : '') +
        '" data-hold="' +
        b +
        '">' +
        v +
        '</button>',
    )
    .join('')
}
export function hud(s, world, input) {
  const { k, p, job } = s,
    puzzle = isPuzzle(k),
    mobile = input.touch
  const c = el('overlay').getContext('2d'),
    w = innerWidth,
    h = innerHeight
  c.clearRect(0, 0, w, h)
  const state = [s.metro, s.ridge, s.flying, s.car, input.pad, mobile, s.roamMode].join()
  if (s.hudState !== state) {
    s.hudState = state
    el('hud').className = mobile ? 'touch' : ''
    el('touchpad').hidden = puzzle
    el('openmap').hidden = puzzle
    el('hint').innerHTML = puzzle ? '' : controls(s, input.pad)
    el('touchbuttons').innerHTML = puzzle ? '' : buttons(s)
  }
  if (s.metro) {
    text('place', countyLabel(s.county) + '   /   ' + s.save.visits.length + ' of 614')
    text('task', s.pin?.name || s.street || 'Philadelphia')
    text(
      'count',
      s.mapError
        ? 'Map unavailable · Retry from pause'
        : s.loadingEdge
          ? 'Edge of loaded streets'
          : s.run
            ? 'Gate ' +
              (s.run.index + 1) +
              '/' +
              s.run.gates.length +
              ' · ' +
              clock(s.run.seconds) +
              ' / ' +
              clock(s.run.par)
            : s.courier
              ? 'Stop ' + (s.courier.index + 1) + ' / 3   ·   ' + clock(s.courier.time)
              : s.pin
                ? s.street
                : mobile
                  ? 'Tap map for places'
                  : 'Map · Travel or start a circuit',
    )
  } else if (s.ridge) {
    text('place', s.roam ? 'Skyline Trail' : 'Ch. 01   /   Skyline Trail')
    text('task', s.roam ? s.pin?.name || 'Every signal found' : 'Meet Momo')
    text(
      'count',
      s.roam
        ? s.save.lookouts.length + ' of 12 signals'
        : mobile
          ? 'Push the stick up'
          : 'Move toward the gold ring',
    )
  } else {
    const zone = districts[s.roam ? districtOf(p) : s.zone][0]
    text('place', jobID(job) + '  /  ' + zone)
    text(
      'task',
      s.roam
        ? s.roamMode === 'fight'
          ? 'Win this block'
          : s.pin
            ? 'Follow the waypoint'
            : 'Explore the city'
        : s.beat.title,
    )
    text(
      'count',
      stageText(s) +
        (s.clock ? '   ·   ' + clock(s.clock) : '') +
        (k === 'K' ? '   ·   ' + Math.floor(s.bar) + '%' : '') +
        (routeHint(s) ? '  ·  ' + routeHint(s) : '') +
        (s.roam ? '  ·  ' + clockName(s.day) : ''),
    )
  }
  let value = k === 'L' ? s.cargo : (p.health * 100) / maxHealth(s.save)
  el('life').style.width = clamp(value, 0, 100) + '%'
  el('energy').style.width =
    (s.ridge
      ? p.lift
      : s.metro && s.flying
        ? p.alt / 3.85
        : s.car
          ? p.boost
          : s.walls
            ? Math.max(0, 100 - (p.pulse / 2.7) * 100)
            : p.hype) + '%'
  html('name', founders[s.hero] + '<span>$' + s.save.coins + '</span>')
  text(
    'meterline',
    s.ridge
      ? 'Glide · ' + Math.round(p.lift) + '%'
      : s.metro && s.flying
        ? 'Momo · ' + Math.round(p.alt) + ' m'
        : s.metro && !s.car
          ? s.save.deliveries + ' circuits'
          : s.car
            ? (k === 'L'
                ? 'Cargo ' + Math.round(s.cargo) + '%'
                : Math.round(Math.abs(p.speed) * 2.237) + ' mph') +
              ' · ' +
              (s.heat ? 'Heat ' + s.heat : 'Boost')
            : s.walls
              ? p.pulse > 0
                ? 'Pulse ' + p.pulse.toFixed(1)
                : 'Pulse ready'
              : isBattle(k) || s.roamMode === 'fight'
                ? p.hype === 100
                  ? 'Hype ready'
                  : 'Hype ' + p.hype + '%'
                : s.roam
                  ? s.save.cards.length + ' / 75 cards'
                  : puzzle
                    ? modes[k][0]
                    : 'Rep ' + s.save.rep,
  )
  el('hud').classList.toggle('motor', !!s.car)
  if (s.car) {
    const { gear, rpm } = revs(p.speed)
    text('gear', gear + '')
    text('speed', Math.round(Math.abs(p.speed) * 2.237) + '')
    text('tach-name', models[s.k === 'L' ? 6 : s.save.model])
    el('rpm').style.transform = 'scaleX(' + Math.min(1, rpm / 7400) + ')'
  }
  text('combo', p.combo > 2 ? p.combo + '×' : '')
  if (puzzle) {
    text('compass', '')
    return
  }
  for (const a of world.labels) {
    c.save()
    c.translate(a.x, a.y)
    c.textAlign = 'center'
    c.font = '20px Label'
    c.lineWidth = 4
    c.strokeStyle = ink
    c.fillStyle = a.color
    c.strokeText(a.text, 0, -6)
    c.fillText(a.text, 0, -6)
    if (a.hp !== undefined) {
      c.fillStyle = ink
      c.fillRect(-25.5, -3, 51, 7)
      c.fillStyle = a.color
      c.fillRect(-24, -2, 48 * a.hp, 4)
    }
    c.restore()
  }
  const dest = s.pin ? (s.metro || s.ridge ? s.pin : ridePath(s)[1]) : s.target
  if (dest) {
    const diff = angle(bearing(p, dest) - s.view)
    const d = Math.round(dist(p, dest))
    const next = s.route?.[s.idx + 2]
    const turn = next && angle(bearing(s.target, next) - bearing(s.route[s.idx], s.target)) > 0 ? 'R' : 'L'
    const a = el('compass')
    if (!a.children.length) a.innerHTML = arrow + '<span></span>'
    a.firstElementChild.style.transform = 'rotate(' + diff + 'rad)'
    a.lastElementChild.textContent =
      (d >= 1000 ? (d / 1000).toFixed(1) + ' km' : d + ' m') +
      (next && d < 60 ? ' · ' + (turn === 'R' ? 'Right' : 'Left') : '')
  } else text('compass', '')
  if (!isBattle(k)) {
    const small = w <= 650,
      wide = h < 541 && w > h
    const size = wide ? Math.min(h * 0.2, 94) : small ? 92 : clamp(w * 0.128, 124, 197)
    const x = wide ? w - size / 2 - 16 : size / 2 + (small ? 13 : w * 0.024)
    const y = wide ? h * 0.25 + size / 2 : small || mobile ? h * 0.17 + size / 2 : h - size / 2 - h * 0.045
    const btn = el('openmap')
    btn.style.cssText =
      'width:' + size + 'px;height:' + size + 'px;left:' + (x - size / 2) + 'px;top:' + (y - size / 2) + 'px'
    drawMap(c, s, x, y, size, false)
  } else {
    el('openmap').hidden = true
    if (k === 'K' || k === 'H') {
      c.fillStyle = ink
      c.fillRect(w * 0.36, h * 0.18, w * 0.28, 9)
      c.fillStyle = k === 'K' ? gold : blue
      c.fillRect(w * 0.36, h * 0.18, (w * 0.28 * (k === 'K' ? s.bar : s.node)) / 100, 9)
    }
    for (const q of s.foes) {
      if (q.hp <= 0) continue
      const rel = angle(bearing(p, q) - s.view)
      if (Math.abs(rel) > 1.98 && dist(p, q) > 4) {
        c.save()
        c.translate(w / 2 + Math.sin(rel) * w * 0.29, h * 0.76)
        c.rotate(rel)
        c.fillStyle = red
        c.beginPath()
        c.moveTo(0, -9)
        c.lineTo(9, 7)
        c.lineTo(-9, 7)
        c.fill()
        c.restore()
      }
    }
  }
}
export function puzzle(s, input) {
  const a = el('activity')
  a.hidden = false
  if (s.k === 'P') {
    const { board, n, cursor } = s.puzzle,
      live = power(board, n)
    if (!el('board')) {
      a.innerHTML =
        '<h3>Switchboard</h3><div id="board"></div><p>Turn the tiles to light the whole grid from the top left.</p><button class="aid" data-do="aid">Help · Fix one tile</button>'
    }
    const signature = board.join(',') + '-' + cursor
    if (a.dataset.state === signature && el('board').children.length) return
    a.dataset.state = signature
    el('board').style.gridTemplateColumns = 'repeat(' + n + ',1fr)'
    el('board').innerHTML = board
      .map(
        (v, i) =>
          '<button aria-label="Rotate tile ' +
          (i + 1) +
          '" data-tile="' +
          i +
          '" class="' +
          (live.has(i) ? 'live ' : '') +
          (i === cursor ? 'cursor' : '') +
          '"><svg viewBox="0 0 50 50">' +
          ['25 0', '50 25', '25 50', '0 25']
            .map((end, b) => (v & (1 << b) ? '<path d="M25 25 L' + end + '"/>' : ''))
            .join('') +
          '<circle cx="25" cy="25" r="' +
          (i ? 2 : 7) +
          '"/></svg></button>',
      )
      .join('')
  } else {
    const names = input.pad ? padLabels : labels
    if (!el('music') || a.dataset.mode !== String(input.pad)) {
      a.dataset.mode = input.pad
      a.innerHTML =
        '<h3 id="round"></h3><canvas id="music" width="1000" height="330"></canvas><div id="keys">' +
        names.map((v, i) => '<button data-lane="' + i + '">' + v + '</button>').join('') +
        '</div><p>Hit the matching button when its circle crosses the gold line.</p>'
    }
    text('round', 'On air   /   Set ' + (s.idx + 1) + ' of ' + s.n)
    const c = el('music').getContext('2d')
    c.fillStyle = ink
    c.fillRect(0, 0, 1000, 330)
    const hues = [blue, '#6ff3a3', gold, '#ff8066']
    for (let i = 0; i < 4; i++) {
      c.fillStyle = '#34465c'
      c.fillRect(0, 43 + i * 81, 1000, 3)
    }
    c.fillStyle = '#ffc3433d'
    c.fillRect(125, 0, 126, 330)
    c.fillStyle = gold
    c.fillRect(185, 0, 6, 330)
    for (const q of s.notes) {
      const x = 188 + (q.at - s.music) * 277,
        y = 44 + q.lane * 81
      if (x < 0 || x > 1040) continue
      circle(c, x, y, 34, q.done ? (q.hit ? '#6feab0' : '#8c4764') : hues[q.lane])
      c.fillStyle = ink
      c.font = '44px Label'
      c.textAlign = 'center'
      c.fillText(q.done ? (q.hit ? '+' : '×') : names[q.lane], x, y + 14)
    }
  }
}
