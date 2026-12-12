import { revs, models } from './fleet.js'
import { drawSurvey, countyLabel, rider } from './atlas-ui.js'
import { ventTrail, ridePath, routeHint } from './navigation.js'
import { clamp, dist, bearing, angle, power, S, EDGE, districtOf } from './city.js'
import { cards, isBattle, isPuzzle, stageText, maxHealth, clockName } from './game.js'
import { districts, founders, modes } from './story.js'
import { labels, padLabels } from './input.js'
import { fightHud } from './fight-hud.js'
export const el = (id) => document.getElementById(id)
const text = (id, v) => {
  if (el(id).textContent !== v) el(id).textContent = v
}
const html = (id, v) => {
  if (el(id).innerHTML !== v) el(id).innerHTML = v
}
const gold = '#ffca60',
  blue = '#71efdb',
  red = '#ff6547',
  ink = '#0d1a2e',
  cream = '#fff6df'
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
function fieldMarkers(c, s, X, Z, w, full) {
  const captions = []
  for (const point of s.field.points) {
    const x = X(point.x),
      z = Z(point.z)
    const color =
      typeof point.color === 'number' ? '#' + point.color.toString(16).padStart(6, '0') : point.color || blue
    const dot = full ? 4.5 : 3
    circle(c, x, z, dot + 1.8, ink)
    circle(c, x, z, dot, color)
    if (!full || !point.name) continue
    const left = point.kind === 'tape' || x > w / 2 - 130
    c.font = '20px Label'
    const u = x + (left ? -17 : 17)
    const width = Math.min(120, c.measureText(point.name).width) + 8
    const center = u + (width / 2) * (left ? -1 : 1)
    const v = [z + 6, z - 19, z + 31].find(
      (y) =>
        !captions.some(
          ([a, b, width2]) => Math.abs(a - center) < (width + width2) / 2 && Math.abs(b - y) < 23,
        ),
    )
    if (v === undefined) continue
    captions.push([center, v, width])
    c.textAlign = left ? 'right' : 'left'
    c.lineJoin = 'round'
    c.lineWidth = 7
    c.strokeStyle = ink
    c.strokeText(point.name, u, v, 120)
    c.fillStyle = point === s.pin ? gold : color
    c.fillText(point.name, u, v, 120)
  }
}

// Brickside lots run from 12 m inside each intersection to the opposite curb.
// Limit work on the moving radar to the handful of blocks in its view.
function lots(c, X, Z, r, scale) {
  const inc = S * scale
  const plot = (S - 24) * scale
  for (let j = 0; j < 16; j++) {
    const z = Z(j * S + 12)
    if (z > r || z + plot < -r) continue
    for (let i = 0; i < 16; i++) {
      const x = X(i * S + 12)
      if (x > r || x + plot < -r) continue
      const split = plot * (0.34 + ((i * 5 + j * 7) % 9) * 0.04)
      c.fillStyle = '#0e203a59'
      c.fillRect(x, z, plot, plot)
      c.fillStyle = '#d8f1ef1c'
      c.fillRect(x, z, split - 1, plot * 0.46)
      c.fillRect(x + split, z, plot - split, plot * 0.46)
      c.fillRect(x, z + plot * 0.5, plot, plot * 0.5)
      c.fillStyle = '#04142540'
      c.fillRect(x + 0.22 * inc, z + 0.22 * inc, 0.26 * inc, 0.26 * inc)
    }
  }
}
function tunnelMap(c, s, x, y, w, full) {
  const { stations, exit, drones, level } = s.underground
  const end = -(level + 1) * 30 - 6
  const scale = w / (full ? 10 - end : 38)
  const X = (u) => (u - (full ? 0 : s.p.x)) * scale
  const Z = (v) => (v - (full ? (4 + end) / 2 : s.p.z)) * scale
  const r = w / 2
  function strip(x1, x2, z1, z2, color) {
    c.fillStyle = color
    c.fillRect(X(x1), Z(z1), (x2 - x1) * scale, (z2 - z1) * scale)
  }
  c.save()
  c.translate(x, y)
  c.beginPath()
  if (full) c.rect(-r, -r, w, w)
  else c.arc(0, 0, r, 0, Math.PI * 2)
  c.fillStyle = '#051221'
  c.fill()
  c.clip()
  if (!full) c.rotate(-s.view)
  strip(-8, 8, end, 4, '#2b475d')
  for (const u of [-8, 7.6]) strip(u, u + 0.4, end, 4, '#9bb8c5')
  for (const station of stations) {
    const a = station.z - 26,
      b = station.z - 18
    strip(-8, 8, a, b, '#050b17')
    strip(-8, 8, a, a + 0.5, '#e78357')
    strip(-8, 8, b - 0.5, b, '#e78357')
    if (station.bridge > 0) strip(-1.8, 1.8, b - 8 * station.bridge, b, '#70bdb4')
    for (const node of station.nodes) {
      circle(c, X(node.x), Z(node.z), 4.6, ink)
      circle(c, X(node.x), Z(node.z), 3.5, node.lit ? blue : cream)
    }
  }
  for (const d of drones) {
    if (!d.ally && stations[d.id]?.solved) continue
    circle(c, X(d.x), Z(d.z), 3, d.ally ? blue : d.stun > 0 ? '#8097ae' : red)
  }
  strip(-1.6, 1.6, exit.z - 0.6, exit.z + 0.6, blue)
  if (s.field?.points?.length) fieldMarkers(c, s, X, Z, w, full)
  if (s.target) {
    const ratio = full ? 1 : Math.min(1, (r - 9) / Math.max(1, dist(s.p, s.target) * scale))
    const u = X(s.target.x) * ratio,
      v = Z(s.target.z) * ratio
    circle(c, u, v, 6, ink)
    circle(c, u, v, 4.6, gold)
  }
  rider(c, X(s.p.x), Z(s.p.z), s.p.yaw, full ? 1 : 0.72)
  c.restore()
}
export function drawMap(c, s, x, y, w, full) {
  if (s.underground) return tunnelMap(c, s, x, y, w, full)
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
  if (full) {
    c.strokeStyle = '#8caead'
    c.lineWidth = 3
    c.stroke()
  }
  c.clip()
  const scale = w / (s.walls ? 89 : full ? EDGE + 100 : s.car ? 445 : s.frequency ? 165 : 185)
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
    for (const [, x1, z1, x2, z2, , color] of districts) {
      c.fillStyle = color + '40'
      c.fillRect(X((x1 - 0.5) * S), Z((z1 - 0.5) * S), scale * (x2 - x1 + 1) * S, scale * (z2 - z1 + 1) * S)
    }
    lots(c, X, Z, radius, scale)
    c.lineWidth = Math.max(2, scale * 17)
    c.strokeStyle = '#162b40'
    c.beginPath()
    for (let j = 0; j <= 16; j++) {
      c.moveTo(X(0), Z(j * S))
      c.lineTo(X(EDGE), Z(j * S))
      c.moveTo(X(j * S), Z(0))
      c.lineTo(X(j * S), Z(EDGE))
    }
    c.stroke()
    c.lineWidth = Math.max(1, scale * 10)
    c.strokeStyle = full ? '#51677e' : '#8193a2'
    c.stroke()
    for (const [i, q] of cards.entries())
      if (!s.save.cards.includes(i)) circle(c, X(q.x), Z(q.z), full ? 2.3 : 2, cream)
    if (!s.mail) for (const q of s.eventsAt || []) circle(c, X(q.x), Z(q.z), 5, red)
    for (const q of s.parked || []) circle(c, X(q.x), Z(q.z), 4, blue)
    if (full)
      for (const [label, x1, z1, x2, z2] of districts) {
        c.font = 'bold ' + Math.round(w / (s.frequency ? 30 : 23)) + 'px Label'
        c.textAlign = 'center'
        c.fillStyle = cream
        c.strokeStyle = ink
        c.lineWidth = 5
        const row = s.frequency ? (z1 < 4 ? z1 + 0.6 : z2 - 0.4) : (z1 + z2) * 0.5
        const at = [label.toUpperCase(), X((x1 + x2) * 0.5 * S), Z(row * S)]
        c.strokeText(...at)
        c.fillText(...at)
      }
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
  if (s.frequency && s.field?.points) fieldMarkers(c, s, X, Z, w, full)
  if (s.pin) {
    circle(c, X(s.pin.x), Z(s.pin.z), full ? 8 : 6, ink)
    circle(c, X(s.pin.x), Z(s.pin.z), full ? 6 : 4.5, gold)
  }
  if (target) {
    circle(c, X(target.x), Z(target.z), full ? 8 : 4.5, gold)
  }
  rider(c, X(p.x), Z(p.z), p.yaw, full ? 1.4 : s.walls ? 0.55 : clamp(w / 140, 0.71, 1))
  c.restore()
}

// The button owns the radar. CSS can position it around safe areas without
// requiring a second, independently positioned hit target on the overlay.
function radar(s, w, h, mobile) {
  const btn = el('openmap')
  const narrow = w <= 700
  const size = Math.round(
    h <= 540 && h < w
      ? clamp(h * 0.22, 68, 100)
      : narrow
        ? clamp(w * 0.244, 76, 104)
        : mobile
          ? clamp(w * 0.135, 108, 146)
          : clamp(w * 0.124, 122, 182),
  )
  let map = btn.firstElementChild
  if (!map) map = btn.appendChild(document.createElement('canvas'))
  const pixels = Math.round(size * Math.min(devicePixelRatio, 2))
  if (map.width !== pixels || map.height !== pixels) map.width = map.height = pixels
  if (btn.style.width !== size + 'px') btn.style.width = btn.style.height = size + 'px'
  const c = map.getContext('2d'),
    r = size / 2
  c.setTransform(pixels / size, 0, 0, pixels / size, 0, 0)
  c.clearRect(0, 0, size, size)
  drawMap(c, s, r, r, size, false)
  if (s.walls) return
  c.save()
  c.translate(r, r)
  c.rotate(-s.view)
  c.lineWidth = 1.2
  c.strokeStyle = '#e0f8ff9c'
  c.beginPath()
  for (let i = 1; i < 24; i++) {
    const a = (i * Math.PI) / 12
    const tick = i % 6 === 0 ? 8 : 4
    c.moveTo(Math.sin(a) * (r - 1), -Math.cos(a) * (r - 1))
    c.lineTo(Math.sin(a) * (r - tick), -Math.cos(a) * (r - tick))
  }
  c.stroke()
  c.translate(0, 10 - r)
  c.rotate(s.view)
  circle(c, 0, 0, 8, ink)
  c.fillStyle = cream
  c.font = '12px Label'
  c.textAlign = 'center'
  c.fillText('N', 0, 4)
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
  const base = s.underground
    ? [
        ['WASD', 'LS', 'Move'],
        ['Shift', 'A', 'Run'],
        ['Space', 'A', 'Hover'],
        ['J', 'X', 'Pulse'],
        ['Q C', 'RS', 'Look'],
        ['M', 'View', 'Help'],
      ]
    : s.car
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
              ['WASD', 'LS', 'Move', 'move'],
              ['J', 'X', 'Light', 'hit'],
              ['K', 'Y', 'Heavy', 'heavy'],
              ['L', 'RB', 'Block / parry', 'guard'],
              ['X', 'B', 'Dodge', 'dodge'],
              ['Space', 'A', 'Jump', 'jump'],
              ['F', 'RT', 'Momo', 'special'],
            ]
          : [
              ['WASD', 'LS', 'Move'],
              ['Shift', 'A', 'Run'],
              ['Space', 'A', 'Jump'],
              ['Q C', 'RS', 'Look'],
            ]
  if (s.ridge) base[2][2] = 'Hold to glide'
  if (s.frequency && !s.car && !s.errand && s.roamMode !== 'fight') {
    if (s.hero === 3) {
      base[2][2] = 'Hold to fly'
      if (!s.mail) base.push(['J', 'X', 'Scan'])
    } else if (s.save.frequency?.market.mods.glide) base[2][2] = 'Jump / glide'
    if (!s.mail) base.push(['G', 'Y', s.hero === 3 ? 'Back to crew' : 'Tag Momo'])
  }
  if (s.metro && !s.car) {
    if (s.flying) base[2] = ['G', 'Y', 'Land']
    else base.push(['G', 'Y', 'Fly'])
    if (s.flying) {
      base[1][2] = 'Climb / boost'
      base.push(['L', 'RB', 'Lower'])
    }
  }
  if (s.metro || s.frequency) base.push(['M', 'View', s.metro ? 'Places' : 'Map'])
  if (s.roam && !s.underground && !s.ridge && !s.flying && (!s.frequency || s.car))
    base.push(['E', 'LB', s.car ? 'Exit' : 'Drive'])
  if (pad && base[1]?.[1] === 'A' && base[2]?.[1] === 'A') {
    base[1][2] += ' / ' + base[2][2].toLowerCase()
    base.splice(2, 1)
  }
  return base
    .map(
      ([a, b, c, action]) =>
        '<span' +
        (action ? ' data-bind="' + action + '"' : '') +
        '><kbd>' +
        (pad ? b : a) +
        '</kbd>' +
        c +
        '</span>',
    )
    .join('')
}

const glyphs = {
  Gas: 'M6 17l6-6 6 6M6 10l6-6 6 6',
  Brake: 'M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14M12 6a6 6 0 1 0 0 12 6 6 0 1 0 0-12M12 9v3m0 2.5v.2',
  Drift: 'M3 20c0-7 11-5 11-11M8 21c0-4 11-4 11-12M9 8l7-5 5 5',
  Reset: 'M3 5v6h6M4 10a8 8 0 1 1 1.5 7',
  Boost: 'M14 2L4 14h7l-1 8 10-13h-7Z',
  Exit: 'M10 4H4v16h6M9 12h12m-5-5 5 5-5 5',
  Car: 'M3 12h18v6H3zM5 12l2-6h10l2 6M5 18v2m14-2v2M6 15h1m10 0h1',
  Left: 'M19 18v-4a5 5 0 0 0-5-5H4m5-5-5 5 5 5',
  Right: 'M5 18v-4a5 5 0 0 1 5-5h10m-5-5 5 5-5 5',
  Run: 'M14 4a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0M4 11l4-4 5 1-3 6 5 2 1 5M13 8l4 4h4M10 14l-3 5H2',
  Jump: 'M12 16V3m-6 6 6-6 6 6M5 21h14',
  Glide: 'M2 5l10 3 10-3-4 9-6 5-6-5ZM12 8v11',
  Land: 'M12 3v13m-6-6 6 6 6-6M5 21h14',
  Fly: 'M12 20L3 9l9-6 9 6-9 11M12 3v17M3 9l9 3 9-3',
  Lower: 'M6 6l6 6 6-6M6 13l6 6 6-6',
  Pulse: 'M2 12h5l3-8 4 16 3-8h5',
  Roll: 'M4 10a8 8 0 1 1 8 10H3m2-15v6h6',
  Dodge: 'M3 6h9M3 12h5M3 18h9m1-6h8m-5-5 5 5-5 5',
  Block: 'M12 2l8 4v5q0 7-8 11-8-4-8-11V6Z',
  Light: 'M4 14V8q0-4 4-3h8l2 8-4 3v4H7v-3ZM14 11h5l2 2-5 4M8 5v4m4-4v4',
  Heavy: 'M12 2l3 6 7-2-3 6 3 6-7-2-3 6-3-6-7 2 3-6-3-6 7 2Z',
  Momo: 'M4 8h16v11H4ZM12 8V3M9 3h6M2 11v5m20-5v5M9 12v3m6-3v3',
  Crew: 'M12 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8ZM4 21a8 7 0 0 1 16 0Z',
  Scan: 'M7 4H4v3m13-3h3v3M4 17v3h3m10 0h3v-3M2 12h5l3-5 4 10 3-5h5',
  Hover: 'M4 10l8-7 8 7M12 3v12M4 20h16',
}
function buttons(s) {
  let pairs = s.underground
    ? [
        ['hit', 'Pulse'],
        ['lookL', 'Left'],
        ['lookR', 'Right'],
        ['jump', 'Hover'],
        ['run', 'Run'],
      ]
    : s.car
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
              ['guard', 'Block'],
              ['dodge', 'Dodge'],
              ['special', 'Momo'],
              ['jump', 'Jump'],
              ['heavy', 'Heavy'],
              ['hit', 'Light'],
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
  if (s.frequency && !s.car && !s.errand && s.roamMode !== 'fight') {
    if (s.hero === 3) {
      pairs[2][1] = 'Fly'
      if (!s.mail) pairs.splice(2, 0, ['hit', 'Scan'])
    } else if (s.save.frequency?.market.mods.glide) pairs[2][1] = 'Glide'
    if (!s.mail) pairs.unshift(['lift', s.hero === 3 ? 'Crew' : 'Momo'])
  }
  if (s.roam && !s.underground && !s.ridge && !s.flying && (!s.frequency || s.car))
    pairs.unshift(['action', s.car ? 'Exit' : 'Car'])
  return pairs
    .map(
      ([b, v], i) =>
        '<button class="' +
        (i === pairs.length - 1 ? 'primary' : '') +
        '" data-hold="' +
        b +
        '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
        glyphs[v] +
        '"/></svg>' +
        v +
        '</button>',
    )
    .join('')
}

function instrumentPanel(s) {
  const { gear, rpm } = revs(s.p.speed)
  if (!el('rev-arc')) {
    const arc = 'd="M28.51 134.67A76 76 0 1 1 151.49 134.67" pathLength="100"'
    el('dashboard').removeAttribute('aria-hidden')
    el('dashboard').insertAdjacentHTML(
      'afterbegin',
      '<svg viewBox="0 0 180 160" aria-hidden="true" fill="none">' +
        '<path ' +
        arc +
        ' stroke="#496071" stroke-width="5"/>' +
        '<path ' +
        arc +
        ' stroke="#ff8866" stroke-width="5" stroke-dasharray="0 85 15"/>' +
        '<path ' +
        arc +
        ' id="rev-arc" stroke-width="5" stroke-dasharray="100"/>' +
        '<g transform="translate(11 11) scale(.878)">' +
        '<path ' +
        arc +
        ' stroke="#d0e3ea" stroke-width="6" stroke-dasharray=".55 1.94"/>' +
        '<path ' +
        arc +
        ' stroke="#fef5df" stroke-width="11" stroke-dasharray=".65 11.76"/>' +
        '</g></svg>',
    )
  }
  text('gear', String(gear))
  text('speed', String(Math.round(Math.abs(s.p.speed) * 2.237)))
  text('tach-name', models[s.k === 'L' ? 6 : s.save.model])
  const rev = clamp(rpm / 7600, 0, 1)
  el('rev-arc').style.strokeDashoffset = String(100 * (1 - rev))
  el('rev-arc').style.stroke = rev > 0.85 ? '#ff7751' : blue
  el('rpm').style.transform = 'scaleX(' + rev + ')'
}
function fieldAction(s, input) {
  let btn = el('interact')
  const action = (s.frequency || s.underground) && !s.car && s.field?.interact
  if (!action) {
    if (btn && !btn.hidden) btn.hidden = true
    return
  }
  if (!btn) {
    btn = document.createElement('button')
    btn.id = 'interact'
    btn.dataset.hold = 'action'
    btn.innerHTML = '<kbd id="action-key"></kbd><span id="action-name"></span>'
    el('hud').appendChild(btn)
  }
  if (btn.hidden) btn.hidden = false
  text('action-key', input.pad ? 'LB' : 'E')
  text('action-name', action)
}
function bar(id, label, percent) {
  const b = el(id)
  const v = String(Math.round(clamp(percent, 0, 100)))
  if (b.getAttribute('aria-label') !== label) {
    b.setAttribute('role', 'progressbar')
    b.setAttribute('aria-label', label)
  }
  if (b.getAttribute('aria-valuenow') !== v) {
    b.setAttribute('aria-valuenow', v)
    b.style.width = v + '%'
  }
}
function meters(s, worldPlay, flight) {
  const { k, p, save } = s
  html('name', founders[s.hero] + '<span>$' + save.coins + '</span>')
  if (k === 'L') bar('life', 'Cargo', s.cargo)
  else bar('life', 'Health', (p.health * 100) / maxHealth(save))
  let line
  if (s.underground) {
    bar('energy', 'Hover fuel', p.lift)
    line =
      'Fuel ' +
      Math.round(p.lift) +
      '% · ' +
      (p.pulse > 0 ? 'Pulse ' + p.pulse.toFixed(1) + 's' : 'Pulse ready')
  } else if (worldPlay) {
    const xp = save.frequency?.xp || 0
    if (flight) bar('energy', 'Lift', p.lift)
    else bar('energy', 'Next skill point', xp % 100)
    line =
      s.hero === 3 && !s.errand
        ? 'Lift ' +
          Math.round(p.lift) +
          '% · ' +
          (s.mail ? 'Air mail' : p.pulse > 0 ? 'Scan ' + p.pulse.toFixed(1) + 's' : 'Scan ready')
        : xp + ' XP' + (flight ? ' · Glide ' + Math.round(p.lift) + '%' : '')
  } else if (s.ridge) {
    bar('energy', 'Glide', p.lift)
    line = 'Glide · ' + Math.round(p.lift) + '%'
  } else if (s.metro && s.flying) {
    bar('energy', 'Altitude', p.alt / 3.85)
    line = 'Momo · ' + Math.round(p.alt) + ' m'
  } else if (s.car) {
    bar('energy', 'Boost', p.boost)
    line =
      (k === 'L' ? 'Cargo ' + Math.round(s.cargo) + '% · ' : '') +
      (s.heat ? 'Heat ' + s.heat + ' · ' : '') +
      'Boost ' +
      Math.round(p.boost) +
      '%'
    instrumentPanel(s)
  } else if (s.metro) {
    line = save.deliveries + (save.deliveries === 1 ? ' circuit' : ' circuits')
  } else if (s.walls) {
    bar('energy', 'Pulse', 100 - (p.pulse / 2.7) * 100)
    line = p.pulse > 0 ? 'Pulse ' + p.pulse.toFixed(1) + 's' : 'Pulse ready'
  } else {
    bar('energy', 'Hype', p.hype)
    if (isBattle(k) || s.roamMode === 'fight')
      line = p.hype >= 100 ? 'Momo ready' : 'Hype ' + Math.floor(p.hype) + '%'
    else if (s.roam) line = save.cards.length + ' / 75 cards'
    else line = isPuzzle(k) ? modes[k][0] : 'Rep ' + save.rep
  }
  text('meterline', line)
}
export function hud(s, world, input) {
  const { k, p, job } = s,
    puzzle = isPuzzle(k),
    mobile = input.touch
  const c = el('overlay').getContext('2d'),
    w = innerWidth,
    h = innerHeight
  c.clearRect(0, 0, w, h)
  const worldPlay = s.frequency && !s.car && s.roamMode !== 'fight'
  const fighting = isBattle(k) || s.roamMode === 'fight'
  const flight = worldPlay && !s.errand && (s.hero === 3 || s.save.frequency?.market.mods.glide > 0)
  const state = [
    k,
    s.frequency,
    !!s.underground,
    !!s.arena,
    !!s.mail,
    !!s.errand,
    worldPlay && s.hero === 3,
    flight,
    s.metro,
    s.ridge,
    s.flying,
    s.car,
    input.pad,
    mobile,
    s.roamMode,
  ].join()
  if (s.hudState !== state) {
    s.hudState = state
    const board = el('hud')
    board.classList.toggle('touch', mobile)
    board.classList.toggle('fighting', fighting)
    board.classList.toggle('fight-night', !!s.arena)
    board.classList.remove('charged')
    board.classList.toggle('motor', !!s.car)
    board.classList.toggle('field', !!s.frequency)
    board.classList.toggle('airmail', !!s.mail)
    board.classList.toggle('puzzle', puzzle)
    board.classList.toggle('surveying', !!(s.metro || s.ridge))
    board.classList.toggle('pedestrian', !!(s.metro && !s.car && !s.flying))
    board.classList.toggle('maze', !!s.walls)
    el('touchpad').hidden = puzzle
    el('openmap').hidden = puzzle || isBattle(k)
    el('openmap').setAttribute('aria-label', s.underground ? 'Expedition help and exit' : 'Open map')
    el('hint').innerHTML = puzzle ? '' : controls(s, input.pad)
    el('touchbuttons').innerHTML = puzzle ? '' : buttons(s)
  }
  fieldAction(s, input)
  if (fighting) fightHud(s, input, maxHealth(s.save))
  if (s.arena) {
    // Both corners and the round clock replace the campaign objective.
    text('compass', '')
  } else if ((s.frequency || s.underground) && s.field) {
    text('place', s.field.place)
    text('task', s.field.task)
    text('count', s.field.count)
  } else if (s.metro) {
    text('place', countyLabel(s.county))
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
                : s.save.visits.length + ' / 614 places',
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
  if (!s.arena) meters(s, worldPlay, flight)
  text('combo', !fighting && p.combo > 2 ? p.combo + '×' : '')
  if (puzzle) {
    text('compass', '')
    return
  }
  for (const a of world.labels) {
    if (s.arena && s.foes.length === 1 && a.hp !== undefined) continue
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
  const dest = s.underground ? s.target : s.pin ? (s.metro || s.ridge ? s.pin : ridePath(s)[1]) : s.target
  if (dest) {
    const diff = angle(bearing(p, dest) - s.view)
    const d = Math.round(dist(p, dest))
    const next = s.route?.[s.idx + 2]
    const turn = next ? angle(bearing(s.target, next) - bearing(s.route[s.idx], s.target)) : 0
    const a = el('compass')
    if (!a.children.length) a.innerHTML = arrow + '<span></span>'
    a.firstElementChild.style.transform = 'rotate(' + diff + 'rad)'
    const label =
      (d >= 1000 ? (d / 1000).toFixed(1) + ' km' : d + ' m') +
      (Math.abs(turn) > 0.3 && d < 60 ? ' · ' + (turn > 0 ? 'Right' : 'Left') : '')
    if (a.lastElementChild.textContent !== label) a.lastElementChild.textContent = label
  } else if (el('compass').firstChild) el('compass').replaceChildren()
  if (!isBattle(k)) {
    radar(s, w, h, mobile)
  } else {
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
