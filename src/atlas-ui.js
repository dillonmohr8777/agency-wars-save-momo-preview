import data from './places.js'
import { local, lonlat, mapLinks, countyAt, town, nearestPlace } from './region.js'
import { altitude, lookouts, pathCenter } from './terrain.js'
import { clamp, dist } from './city.js'

const ink = '#0c1d30',
  sea = '#0c2538',
  gold = '#ffca60',
  mint = '#71efdb',
  cream = '#fff6df'
const get = (id) => document.getElementById(id)
export const countyLabel = (id) => data.counties[id]?.slice(0, 2).join(' · ') || 'Greater Philadelphia'
const canvasPoint = (e, canvas) => {
  const box = canvas.getBoundingClientRect()
  return [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height]
}
function spot(c, x, y, r, color) {
  c.beginPath()
  c.fillStyle = color
  c.arc(x, y, r, 0, 2 * Math.PI)
  c.fill()
}
function caption(c, x, y, v, col = cream, size = 18, limit = 620) {
  c.font = size + 'px Label'
  c.textAlign = 'center'
  c.lineJoin = 'round'
  c.lineWidth = 5
  c.strokeStyle = ink
  c.strokeText(v, x, y, limit)
  c.fillStyle = col
  c.fillText(v, x, y, limit)
}
function path(c, arr, X, Z) {
  c.moveTo(X(arr[0]), Z(arr[1]))
  for (let j = 2; j < arr.length; j += 2) c.lineTo(X(arr[j]), Z(arr[j + 1]))
}
export function rider(c, x, y, d, scale = 1) {
  c.save()
  c.translate(x, y)
  c.rotate(d)
  c.scale(scale, scale)
  c.fillStyle = mint
  c.lineJoin = 'round'
  c.lineWidth = 2.2
  c.strokeStyle = ink
  c.beginPath()
  c.moveTo(0, -12)
  c.lineTo(9, 8)
  c.lineTo(0, 5)
  c.lineTo(-9, 8)
  c.closePath()
  c.fill()
  c.stroke()
  c.fillStyle = '#effff9'
  c.beginPath()
  c.moveTo(0, -9)
  c.lineTo(0, 4)
  c.lineTo(-6, 6)
  c.fill()
  c.restore()
}

// Shade the actual trail relief once. The moving radar and the full chart use
// exactly the same two-metre contours, including when the view turns.
let relief
function terrainSheet() {
  if (relief) return relief
  const size = 480
  relief = document.createElement('canvas')
  relief.width = relief.height = size
  const ctx = relief.getContext('2d')
  const image = ctx.createImageData(size, size)
  const row = new Float32Array(size)
  for (let j = 0; j < size; j++) {
    let left
    for (let i = 0; i < size; i++) {
      const y = altitude((i / size - 0.5) * 320, (j / size - 0.5) * 320)
      const level = Math.floor(y / 2)
      const edge = i && j && (Math.floor(left / 2) !== level || Math.floor(row[i] / 2) !== level)
      const light = i && j ? clamp(46 * (2 * y - left - row[i]), -20, 22) : 0
      const h = clamp((y + 13) / 22, 0, 1)
      const shade = edge ? -19 : light
      const at = (j * size + i) * 4
      image.data[at] = 23 + 68 * h + shade
      image.data[at + 1] = 69 + 73 * h + shade
      image.data[at + 2] = (y < -15 ? 125 : 79 + 18 * h) + shade
      image.data[at + 3] = 255
      left = row[i] = y
    }
  }
  ctx.putImageData(image, 0, 0)
  return relief
}
function trailMap(c, s, X, Z, full, w) {
  c.drawImage(terrainSheet(), X(-160), Z(-160), X(160) - X(-160), Z(160) - Z(-160))
  c.lineWidth = full ? 8 : 2.7
  c.strokeStyle = '#e5c994'
  c.lineCap = 'round'
  c.beginPath()
  for (let z = -92; z < 77; z++) c.lineTo(X(pathCenter(z)), Z(z))
  c.stroke()
  if (s.roam)
    for (const t of lookouts) {
      const found = s.save.lookouts.includes(t.id)
      const color = found ? mint : cream
      spot(c, X(t.x), Z(t.z), full ? 11 : 4.3, ink)
      spot(c, X(t.x), Z(t.z), full ? 8 : 3, color)
      if (full) {
        const tx = clamp(X(t.x), 76 - w / 2, w / 2 - 76)
        caption(c, tx, Z(t.z) + (t.id === 11 ? 35 : -17), t.name, color, 22, 145)
      }
    }
}
// The same street geometry is drawn many times as the player rotates. Keep
// vector paths with their source tile so leaving a neighborhood releases both.
const traces = new WeakMap()
function tileTraces(tile) {
  if (traces.has(tile)) return traces.get(tile)
  const roads = [new Path2D(), new Path2D()]
  const blocks = new Path2D()
  const x = (v) => v - tile.ox,
    z = (v) => v - tile.oz
  for (const b of tile.buildings) {
    if (b.area < 15) continue
    for (const ring of b.polygon) {
      path(blocks, ring, x, z)
      blocks.closePath()
    }
  }
  for (const road of tile.roads) path(roads[+(road.width >= 9)], road.pts, x, z)
  const result = { roads, blocks }
  traces.set(tile, result)
  return result
}
function localMap(c, s, X, Z, scale, full, w) {
  const size = w / (2 * scale) + 16
  for (const tile of s.tiles || []) {
    if (
      tile.ox > s.p.x + size ||
      tile.oz > s.p.z + size ||
      tile.ox + 512 < s.p.x - size ||
      tile.oz + 512 < s.p.z - size
    )
      continue
    for (const [set, color] of [
      [tile.water, '#17658c'],
      [tile.park, '#256257'],
    ]) {
      c.fillStyle = color
      for (const poly of set) {
        c.beginPath()
        for (const ring of poly) path(c, ring, X, Z)
        c.fill('evenodd')
      }
    }
    const { roads, blocks } = tileTraces(tile)
    c.save()
    c.translate(X(tile.ox), Z(tile.oz))
    c.scale(scale, scale)
    c.fillStyle = '#253e54'
    c.fill(blocks, 'evenodd')
    c.strokeStyle = '#355168'
    c.lineWidth = 0.75 / scale
    c.stroke(blocks)
    c.lineJoin = c.lineCap = 'round'
    for (let i = 0; i < roads.length; i++) {
      const width = i ? Math.max(2.4 / scale, 8) : Math.max(1.2 / scale, 4)
      c.strokeStyle = ink
      c.lineWidth = width + 1.5 / scale
      c.stroke(roads[i])
      c.strokeStyle = i ? '#97b5bd' : '#536e83'
      c.lineWidth = width
      c.stroke(roads[i])
    }
    c.restore()
  }
  const labels = []
  for (const [i, [name, , x, z]] of data.towns.entries()) {
    if (Math.abs(x - s.p.x) > size || Math.abs(z - s.p.z) > size) continue
    const col = s.save.visits.includes(i) ? mint : cream
    spot(c, X(x), Z(z), full ? 8 : 4, ink)
    spot(c, X(x), Z(z), full ? 5.5 : 2.5, col)
    if (!full || Math.abs(X(x)) > w / 2 || Math.abs(Z(z)) > w / 2) continue
    const u = clamp(X(x), 119 - w / 2, w / 2 - 119)
    const v = Z(z) < 40 - w / 2 ? Z(z) + 32 : Z(z) - 14
    if (labels.some(([a, b]) => Math.abs(a - u) < 225 && Math.abs(b - v) < 27)) continue
    labels.push([u, v])
    caption(c, u, v, name, col, 22, 224)
  }
}
export function drawSurvey(c, s, x, y, w, full = false, preview = null) {
  const { p } = s,
    goal = preview || s.pin || s.target,
    route = !preview && s.run,
    r = w / 2
  const span = s.metro ? (full ? 650 : s.flying ? 620 : s.car ? 355 : 182) : full ? 210 : 92
  const scale = w / span,
    cx = full && s.ridge ? 0 : p.x,
    cz = full && s.ridge ? 0 : p.z
  const X = (v) => (v - cx) * scale,
    Z = (v) => (v - cz) * scale
  c.save()
  c.translate(x, y)
  c.beginPath()
  if (full) c.rect(-r, -r, w, w)
  else c.arc(0, 0, r, 0, Math.PI * 2)
  c.fillStyle = ink
  c.fill()
  if (full) {
    c.strokeStyle = '#8caead'
    c.lineWidth = 3
    c.stroke()
  }
  c.clip()
  if (!full) c.rotate(-s.view)
  if (s.metro) localMap(c, s, X, Z, scale, full, w)
  else trailMap(c, s, X, Z, full, w)
  if (goal) {
    c.beginPath()
    c.lineJoin = c.lineCap = 'round'
    if (!route) c.setLineDash(full ? [8, 9] : [3, 5])
    c.moveTo(X(p.x), Z(p.z))
    c.lineTo(X(goal.x), Z(goal.z))
    if (route) for (const stop of route.gates.slice(route.index + 1)) c.lineTo(X(stop.x), Z(stop.z))
    c.lineWidth = full ? 9 : 4
    c.strokeStyle = ink
    c.stroke()
    c.lineWidth = full ? 5 : 2.5
    c.strokeStyle = gold
    c.stroke()
    c.setLineDash([])
    const ratio = full ? 1 : Math.min(1, (r - 9) / Math.max(1, dist(p, goal) * scale))
    const u = X(goal.x) * ratio,
      v = Z(goal.z) * ratio
    spot(c, u, v, full ? 15 : 6.5, ink)
    spot(c, u, v, full ? 12 : 5, gold)
    spot(c, u, v, full ? 6 : 2, ink)
  }
  rider(c, X(p.x), Z(p.z), p.yaw, full ? 1.65 : clamp(w / 140, 0.71, 1))
  if (full) caption(c, r - 25, -r + 33, 'N', cream, 25)
  c.restore()
}
function extent(county) {
  const rings = county ? data.counties[county][2] : Object.values(data.counties).flatMap((v) => v[2])
  let x = Infinity,
    z = Infinity,
    u = -Infinity,
    v = -Infinity
  for (const a of rings)
    for (let j = 0; j < a.length; j += 2) {
      x = Math.min(x, a[j])
      z = Math.min(z, a[j + 1])
      u = Math.max(u, a[j])
      v = Math.max(v, a[j + 1])
    }
  const w = Math.max(u - x, v - z) * 1.08
  return [(x + u - w) / 2, (z + v - w) / 2, w]
}
function regionalChart(c, s, county, selected) {
  const [x, z, w] = extent(county)
  const X = (v) => ((v - x) * 660) / w,
    Z = (v) => ((v - z) * 660) / w
  c.fillStyle = sea
  c.fillRect(0, 0, 660, 660)
  c.beginPath()
  for (let i = 30; i < 660; i += 50) {
    c.moveTo(i, 0)
    c.lineTo(i, 660)
    c.moveTo(0, i)
    c.lineTo(660, i)
  }
  c.strokeStyle = '#9fccea1a'
  c.lineWidth = 1
  c.stroke()
  c.lineWidth = 2
  for (const [id, [, , rings]] of Object.entries(data.counties)) {
    c.fillStyle = id === selected?.county ? '#226c69' : id === s.county ? '#294f60' : '#1b394c'
    c.strokeStyle = '#83a9b0'
    c.beginPath()
    for (const a of rings) {
      path(c, a, X, Z)
      c.closePath()
    }
    c.fill('evenodd')
    c.stroke()
  }
  for (const [i, [, id, u, v]] of data.towns.entries()) {
    if (county && county !== id) continue
    const visited = s.save.visits.includes(i)
    if (visited) spot(c, X(u), Z(v), county ? 8 : 6, ink)
    spot(c, X(u), Z(v), visited ? (county ? 6 : 4) : county ? 4.6 : 2.4, visited ? mint : '#e8e0c4ac')
  }
  if (s.courier) {
    c.beginPath()
    c.moveTo(X(s.p.x), Z(s.p.z))
    c.strokeStyle = gold
    c.lineWidth = 3
    for (const p of s.courier.stops.slice(s.courier.index)) c.lineTo(X(p.x), Z(p.z))
    c.stroke()
  }
  rider(c, X(s.p.x), Z(s.p.z), s.p.yaw, 1.9)
  if (selected) {
    const a = X(selected.x),
      b = Z(selected.z)
    spot(c, a, b, 17, ink)
    spot(c, a, b, 13, gold)
    spot(c, a, b, 6, ink)
    caption(c, clamp(a, 201, 459), b < 65 ? b + 50 : b - 25, selected.name, gold, 30, 388)
  }
  caption(c, 630, 36, 'N', mint, 27)
  caption(c, 78, 634, Math.round(w / 5000) + ' km', cream, 24)
  c.fillStyle = cream
  c.fillRect(20, 645, 132, 3)
}
export function surveyBody(s, btn, row, primary) {
  if (s.ridge)
    return (
      '<canvas id="map" class="ridge-chart" width="660" height="660" aria-label="Trail map with the next signal marked in gold"></canvas>' +
      (s.roam ? '<p class="tiny">Gold marks your next signal. Mint marks completed stops.</p>' : '') +
      primary('resume', 'Back to play') +
      (s.roam ? row('metro', 'Explore Philly', 'City Hall') : '')
    )
  const [lon, lat] = lonlat(s.p),
    links = mapLinks(s.p)
  const ext = (href, label) =>
    '<a target="_blank" rel="noopener noreferrer" href="' + href + '">' + label + '</a>'
  return (
    '<div class="survey"><div class="geo-controls">' +
    '<div class="geo-nav geo-modes">' +
    btn('resume', 'Resume', 'geo-side') +
    btn('circuit', s.courier ? 'End circuit' : 'Start circuit', 'geo-side') +
    btn(
      'race',
      s.run ? 'End street run' : 'Street run <small>' + s.save.countyWins.length + '/11 golds</small>',
      'street-run',
    ) +
    '</div>' +
    '<p id="where"></p><input id="searchTown" type="search" enterkeyhint="go" autocomplete="off" aria-label="Search locations or coordinates" placeholder="Search places or coordinates"/>' +
    '<div class="geo-list"><select id="county" aria-label="County"></select><select id="destination" aria-label="Destination"></select></div>' +
    '<div class="geo-nav geo-travel">' +
    btn('travel', 'Travel here', 'geo-main') +
    btn('waypoint', s.pin ? 'Replace pin' : 'Set pin', 'geo-side') +
    (s.pin ? btn('unpin', 'Clear pin', 'geo-cancel') : '') +
    '</div>' +
    '<p class="tiny" role="status" id="geo-summary"></p></div><div class="chart">' +
    '<canvas width="660" height="660" id="map" aria-label="Region map. Tap a point to select the nearest destination."></canvas>' +
    '<div class="geo-nav">' +
    btn('detail', 'Street map', 'geo-side') +
    btn('trail', 'Skyline Trail', 'geo-side') +
    '</div></div></div>' +
    '<div class="geo-foot">' +
    lat.toFixed(5) +
    ', ' +
    lon.toFixed(5) +
    ' · ' +
    ext(links.map, 'Google Maps') +
    ' · ' +
    ext(links.street, 'Street View') +
    '<br>City of Philadelphia · US Census · Microsoft US Building Footprints (' +
    ext('https://opendatacommons.org/licenses/odbl/1-0/', 'ODbL') +
    ') · USGS / Mapzen · ' +
    ext('./assets/region/SOURCES.md', 'Map credits') +
    '</div>'
  )
}
export function connectSurvey(s) {
  const canvas = get('map'),
    c = canvas.getContext('2d')
  if (s.ridge) {
    drawSurvey(c, s, 330, 330, 650, true)
    return
  }
  const search = get('searchTown'),
    filter = get('county'),
    list = get('destination'),
    detail = document.querySelector('[data-do="detail"]')
  const countyIds = Object.keys(data.counties).sort((a, b) => countyLabel(a).localeCompare(countyLabel(b)))
  const add = (select, label, value) => select.add(new Option(label, value))
  add(filter, 'All 11 counties', '')
  for (const id of countyIds) add(filter, countyLabel(id), id)
  const last = s.pin?.name ? s.pin : nearestPlace(s.p)
  let selected = last,
    street = false
  get('where').textContent = (s.street || 'On the road') + ' · ' + countyLabel(s.county)
  const show = () => {
    s.selection = selected
    for (const name of ['travel', 'waypoint'])
      document.querySelector('[data-do="' + name + '"]').disabled = !selected
    const km = selected ? dist(s.p, selected) / 1000 : 0
    const walk =
      selected?.index != null
        ? dist(selected, { x: data.towns[selected.index][5], z: data.towns[selected.index][6] })
        : 0
    list.disabled = !selected
    get('geo-summary').textContent = !selected
      ? 'No match. Try a town, landmark or coordinates inside the region.'
      : (km < 1 ? Math.round(km * 1000) + ' m' : km.toFixed(1) + ' km') +
        ' away · ' +
        countyLabel(selected.county) +
        (walk > 100 ? ' · Arrive ' + Math.round(walk) + ' m from the map point' : '') +
        (s.courier || s.run
          ? ' · Travel or a new pin ends this route.'
          : ' · Visit three stops on a circuit to earn cash.')
    if (street) {
      c.clearRect(0, 0, 660, 660)
      drawSurvey(c, s, 330, 330, 660, true, selected?.name === 'Street pin' ? selected : null)
    } else regionalChart(c, s, filter.value, selected)
    detail.textContent = street ? 'Region map' : 'Street map'
    canvas.setAttribute(
      'aria-label',
      street
        ? 'Street map. Tap to select a point on the street.'
        : 'Region map. Tap a point to select the nearest destination.',
    )
  }
  const refresh = (desired) => {
    const q = search.value.trim().toLowerCase()
    const coord = q.match(/^(-?\d{1,3}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)$/)
    list.replaceChildren()
    selected = null
    if (coord) {
      filter.value = ''
      const pt = local(+coord[1], +coord[2]),
        county = countyAt(pt)
      if (county) {
        selected = { ...pt, county, name: 'Map point' }
        add(list, 'Map point · ' + countyLabel(county), 'point')
      }
    } else {
      const rows = data.towns
        .map((_, i) => town(i))
        .filter(
          (p) =>
            (!filter.value || filter.value === p.county) &&
            (!q || (p.name + ' ' + countyLabel(p.county)).toLowerCase().includes(q)),
        )
      if (filter.value || q) rows.sort((a, b) => a.name.localeCompare(b.name))
      for (const t of rows)
        add(
          list,
          (s.save.visits.includes(t.index) ? '✓ ' : '') + t.name + ' · ' + data.counties[t.county][1],
          t.index,
        )
      selected = rows.find((t) => t.index === desired) || rows[0] || null
      if (selected) list.value = String(selected.index)
    }
    show()
  }
  search.oninput = () => {
    street = false
    refresh()
  }
  filter.onchange = () => {
    search.value = ''
    street = false
    refresh()
  }
  list.onchange = () => {
    if (list.value !== 'point') selected = town(+list.value)
    street = false
    show()
  }
  detail.onclick = () => {
    street = !street
    show()
  }
  canvas.onclick = (e) => {
    const [a, b] = canvasPoint(e, canvas)
    if (street) {
      const point = { x: s.p.x + (a - 0.5) * 650, z: s.p.z + (b - 0.5) * 650 }
      selected = { ...point, name: 'Street pin', county: countyAt(point) || s.county }
      search.value = ''
      filter.value = ''
      list.replaceChildren()
      add(list, 'Street pin', 'point')
    } else {
      const [x, z, w] = extent(filter.value)
      const hit = { x: x + a * w, z: z + b * w }
      const near = filter.value
        ? data.towns
            .map((_, i) => town(i))
            .filter((t) => t.county === filter.value)
            .reduce((a, b) => (dist(a, hit) <= dist(b, hit) ? a : b))
        : nearestPlace(hit)
      filter.value = near.county
      search.value = ''
      return refresh(near.index)
    }
    show()
  }
  search.onkeydown = (e) => {
    if (e.key === 'Enter' && selected) {
      e.preventDefault()
      search.blur()
      document.querySelector('[data-do="travel"]').click()
    }
  }
  if (last.index != null) refresh(last.index)
  else {
    add(list, last.name, 'point')
    street = dist(s.p, last) < 320
    show()
  }
}
