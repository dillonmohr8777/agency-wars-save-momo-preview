import data from './places.js'
import { local, lonlat, mapLinks, countyAt, town, nearestPlace } from './region.js'
import { altitude, lookouts, pathCenter } from './terrain.js'
import { dist } from './city.js'

const ink = '#07182a',
  sea = '#0d354b',
  gold = '#ffd477',
  mint = '#66f4db',
  cream = '#fff3d3'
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
function caption(c, x, y, v, col = cream, size = 18) {
  c.font = size + 'px Label'
  c.textAlign = 'center'
  c.lineWidth = 4
  c.strokeStyle = ink
  c.strokeText(v, x, y)
  c.fillStyle = col
  c.fillText(v, x, y)
}
function path(c, arr, X, Z) {
  c.moveTo(X(arr[0]), Z(arr[1]))
  for (let j = 2; j < arr.length; j += 2) c.lineTo(X(arr[j]), Z(arr[j + 1]))
}
function rider(c, x, y, d, scale = 1) {
  c.save()
  c.translate(x, y)
  c.rotate(d)
  c.scale(scale, scale)
  c.fillStyle = mint
  c.lineWidth = 2
  c.strokeStyle = ink
  c.beginPath()
  c.moveTo(0, -11)
  c.lineTo(8, 8)
  c.lineTo(0, 4)
  c.lineTo(-8, 8)
  c.closePath()
  c.fill()
  c.stroke()
  c.restore()
}
function trailMap(c, s, X, Z, full, w) {
  const cells = full ? 72 : 18
  const unit = full ? 210 / cells : 132 / cells
  const left = full ? -105 : s.p.x - 66,
    top = full ? -105 : s.p.z - 66
  for (let i = 0; i < cells; i++)
    for (let j = 0; j < cells; j++) {
      const x = left + i * unit,
        z = top + j * unit,
        y = altitude(x, z)
      c.fillStyle =
        y < -15
          ? '#388b9d'
          : y < -9
            ? '#416f5e'
            : y < -3
              ? '#4d875a'
              : y < 1
                ? '#69a05d'
                : y < 5
                  ? '#7faa5b'
                  : '#a1ad67'
      c.fillRect(X(x), Z(z), X(x + unit) - X(x) + 1, Z(z + unit) - Z(z) + 1)
    }
  c.lineWidth = full ? 9 : 3
  c.strokeStyle = '#dbc289'
  c.beginPath()
  for (let z = -92; z < 77; z++) c.lineTo(X(pathCenter(z)), Z(z))
  c.stroke()
  if (s.roam)
    for (const t of lookouts) {
      const found = s.save.lookouts.includes(t.id)
      spot(c, X(t.x), Z(t.z), full ? 10 : 4, found ? mint : cream)
      if (full) caption(c, X(t.x), Z(t.z) - 15, t.name, found ? mint : cream, 19)
    }
}
function localMap(c, s, X, Z, scale, full) {
  const size = full ? 460 : s.flying ? 330 : s.car ? 174 : 105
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
    if (full) {
      c.fillStyle = '#2c4155'
      c.beginPath()
      for (const b of tile.buildings)
        for (const ring of b.polygon) {
          path(c, ring, X, Z)
          c.closePath()
        }
      c.fill('evenodd')
    }
    for (const major of [false, true]) {
      c.beginPath()
      c.lineWidth = major ? Math.max(2.3, scale * 8) : Math.max(1, scale * 4)
      c.strokeStyle = major ? '#8097a3' : '#455d6b'
      for (const road of tile.roads) if (road.width >= 9 === major) path(c, road.pts, X, Z)
      c.stroke()
    }
  }
  for (const [i, [name, , x, z]] of data.towns.entries()) {
    if (Math.abs(x - s.p.x) > size || Math.abs(z - s.p.z) > size) continue
    const col = s.save.visits.includes(i) ? mint : cream
    spot(c, X(x), Z(z), full ? 6 : 3, col)
    if (full) caption(c, X(x), Z(z) - 10, name, col, 20)
  }
}
export function drawSurvey(c, s, x, y, w, full = false) {
  const { p } = s,
    goal = s.pin || s.target,
    r = w / 2
  const span = s.metro ? (full ? 650 : s.flying ? 460 : s.car ? 240 : 142) : full ? 210 : 92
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
  c.strokeStyle = cream
  c.lineWidth = 3
  c.stroke()
  c.clip()
  if (!full) c.rotate(-s.view)
  if (s.metro) localMap(c, s, X, Z, scale, full)
  else trailMap(c, s, X, Z, full, w)
  if (goal) {
    c.beginPath()
    c.strokeStyle = gold
    c.lineWidth = full ? 4 : 2
    c.setLineDash(full ? [8, 9] : [4, 5])
    c.moveTo(X(p.x), Z(p.z))
    c.lineTo(X(goal.x), Z(goal.z))
    if (s.run) for (const stop of s.run.gates.slice(s.run.index + 1)) c.lineTo(X(stop.x), Z(stop.z))
    c.stroke()
    c.setLineDash([])
    spot(c, X(goal.x), Z(goal.z), full ? 12 : 5, gold)
  }
  rider(c, X(p.x), Z(p.z), p.yaw, full ? 1.75 : 0.84)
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
  c.lineWidth = 2
  for (const [id, [, , rings]] of Object.entries(data.counties)) {
    c.fillStyle = id === selected?.county ? '#366d68' : id === s.county ? '#294f60' : '#1e3d51'
    c.strokeStyle = '#8db6b7'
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
    spot(c, X(u), Z(v), county ? 4.6 : 2.4, visited ? mint : '#dfd9afab')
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
    spot(c, a, b, 12, ink)
    spot(c, a, b, 8, gold)
    caption(c, Math.min(507, Math.max(153, a)), b < 50 ? b + 38 : b - 20, selected.name, gold, 26)
  }
  caption(c, 630, 36, 'N', mint, 24)
  caption(c, 65, 638, Math.round(w / 5000) + ' km', cream, 20)
  c.fillStyle = cream
  c.fillRect(20, 645, 132, 3)
}
export function surveyBody(s, btn, row, primary) {
  if (s.ridge)
    return (
      '<canvas id="map" width="660" height="660"></canvas>' +
      (s.roam
        ? '<p class="tiny">The gold ring leads to the next signal. Hold jump to glide downhill. Mint signals are complete.</p>'
        : '') +
      primary('resume', 'Back to play') +
      (s.roam ? row('metro', 'Explore Philly', 'City Hall') : '')
    )
  const [lon, lat] = lonlat(s.p),
    links = mapLinks(s.p)
  const ext = (href, label) =>
    '<a target="_blank" rel="noopener noreferrer" href="' + href + '">' + label + '</a>'
  return (
    '<div class="survey"><div class="geo-controls">' +
    '<div class="geo-nav">' +
    btn('resume', 'Back to play', 'geo-main') +
    btn('circuit', s.courier ? 'End circuit' : 'Start circuit', 'geo-side') +
    '</div>' +
    btn(
      'race',
      s.run ? 'End street run' : 'Street run · ' + s.save.countyWins.length + ' / 11 county golds',
      'street-run',
    ) +
    '<p id="where"></p><input id="searchTown" type="search" enterkeyhint="go" autocomplete="off" aria-label="Search locations or coordinates" placeholder="Place or latitude, longitude"/>' +
    '<select id="county" aria-label="County"></select><select id="destination" aria-label="Destination"></select>' +
    '<div class="geo-nav">' +
    btn('travel', 'Travel here', 'geo-main') +
    btn('waypoint', s.pin ? 'Replace pin' : 'Set pin', 'geo-side') +
    '</div>' +
    (s.pin ? btn('unpin', 'Clear waypoint', 'geo-cancel') : '') +
    '<p class="tiny" id="geo-summary"></p></div><div class="chart">' +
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
  const last = s.pin || nearestPlace(s.p)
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
    get('geo-summary').textContent = !selected
      ? 'No match. Try a town, landmark or coordinates inside the region.'
      : (km < 1 ? Math.round(km * 1000) + ' m' : km.toFixed(1) + ' km') +
        ' away · ' +
        countyLabel(selected.county) +
        (walk > 100 ? ' · Arrive ' + Math.round(walk) + ' m from the map point' : '') +
        (s.courier || s.run
          ? ' · Travel ends the current route.'
          : ' · Visit three stops on a circuit to earn cash.')
    if (street) {
      c.clearRect(0, 0, 660, 660)
      drawSurvey(c, s, 330, 330, 660, true)
    } else regionalChart(c, s, filter.value, selected)
    detail.textContent = street ? 'Region map' : 'Street map'
  }
  const refresh = (desired) => {
    const q = search.value.trim().toLowerCase()
    const coord = q.match(/^(-?\d{1,3}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)$/)
    list.replaceChildren()
    selected = null
    if (coord) {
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
      list.replaceChildren()
      add(list, 'Street pin', 'point')
    } else {
      const [x, z, w] = extent(filter.value)
      const near = nearestPlace({ x: x + a * w, z: z + b * w })
      filter.value = near.county
      search.value = ''
      refresh(near.index)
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
  refresh(last.index)
}
