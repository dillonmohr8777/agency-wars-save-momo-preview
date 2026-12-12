// The Last Frequency. One hour on the city clock is 60 seconds of active play.
// Prices, radio calls and freight all read the same five physical inventories.
import { districts } from './story.js'
import { clamp } from './city.js'

export const marketNames = [
  'Common Thread Print',
  'Valve & Dial',
  'Southside Auto',
  'The Lightbox',
  'Pier Four Salvage',
]
const names = districts.map(([name]) => name)
const groups = ['Common Thread', 'Radio Underground', 'Crownline']
const goods = ['Copper', 'Glass', 'Cloth']
const base = [14, 11, 8]
const speciality = [2, 0, 1, 1, 0]
const locals = [0, 1, 0, 2, 1]
const recipes = [
  ['glide', 'Kite rig', (tier) => 'Glide · Momo +' + tier + ' m lift', [1, 0, 1]],
  ['armor', 'Shock lining', (tier) => '−' + 12 * tier + '% damage', [0, 2, 1]],
  ['magnet', 'Magnetic reel', (tier) => '+' + (1.15 * tier).toFixed(2) + ' m reach', [2, 1, 0]],
  ['boost', 'Boost coils', (tier) => '+' + tier * 40 + '% boost recharge', [2, 0, 1]],
]
// A city bulletin changes local demand and who is hiring. No wall-clock randomness.
const bulletins = [
  [1, 1, 1, 'A cracked studio window is picking up every train on the El.'],
  [4, 2, 0, 'The dock crew is sewing windbreaks for the overnight shift.'],
  [2, 0, 2, 'Crownline bought every spare starter motor south of Ninth.'],
  [0, 1, 0, 'The print shop needs fresh glass for the exposure table.'],
  [3, 0, 1, 'A pirate signal is leaking out of a penthouse elevator.'],
  [2, 2, 0, 'The ballpark just ordered a mile of pennants.'],
  [1, 0, 1, 'Valve & Dial is turning scrap wire into rooftop aerials.'],
  [3, 1, 2, 'The Lightbox has a midnight deadline for a new marquee.'],
  [4, 1, 1, 'The foghorn crew is repairing the signal lanterns.'],
  [0, 2, 2, 'Crownline wants its colors on every awning in the market.'],
  [2, 1, 0, 'The neighborhood garage is fixing delivery van mirrors for free.'],
  [4, 0, 2, 'A loading crane blew a fuse. Even the foreman is hauling crates.'],
  [1, 2, 1, 'The radio crew needs a sound curtain before the next set.'],
  [0, 0, 0, 'The whole block is wiring up a street stage.'],
  [3, 2, 0, 'Office cleaners are printing banners for their first parade.'],
]
const couriers = ['Rook', 'Echo', 'Prism']
const modes = ['Counter', 'Salvage', 'Co-op']
const tabs = { jobs: 'Jobs', trade: 'Trade', craft: 'Craft', shop: 'Shop' }
const zeroes = () => [0, 0, 0, 0, 0]
const LIMIT = 24
const BAG = 999999

export function newMarket() {
  return {
    rep: [0, 0, 0],
    stock: [1, 1, 1],
    owned: zeroes(),
    mods: { glide: 0, armor: 0, magnet: 0, boost: 0 },
    clock: 0,
    supply: [
      [6, 5, 13],
      [12, 3, 8],
      [3, 12, 6],
      [8, 10, 4],
      [14, 4, 7],
    ],
    tills: zeroes(),
    crates: zeroes(),
    duty: zeroes(),
    freight: null,
    arrival: null,
    runs: 0,
  }
}

const int = (n, max, min = 0) => Number.isSafeInteger(n) && n >= min && n <= max
const time = (n) => Number.isFinite(n) && n >= 0 && n <= 1e12
const vector = (a, len, max, min = 0) =>
  Array.isArray(a) && a.length === len && Array.from(a).every((n) => int(n, max, min))
export function validMarket(m) {
  if (
    !m ||
    !time(m.clock) ||
    !int(m.runs, 1e10) ||
    !vector(m.rep, 3, 100, -100) ||
    !vector(m.stock, 3, BAG) ||
    !vector(m.owned, 5, 3) ||
    !vector(m.tills, 5, 600) ||
    !vector(m.crates, 5, 15) ||
    !vector(m.duty, 5, 2) ||
    !recipes.every(([key]) => int(m.mods?.[key], 3)) ||
    Object.keys(m.mods).length !== recipes.length ||
    !Array.isArray(m.supply) ||
    m.supply.length !== 5 ||
    !Array.from(m.supply).every((a) => vector(a, 3, LIMIT))
  )
    return false
  if (m.owned.some((rank, d) => !rank && (m.tills[d] || m.crates[d] || m.duty[d]))) return false
  const a = m.arrival
  if (
    a != null &&
    !(
      int(a.side, 2) &&
      int(a.from, 4) &&
      int(a.to, 4) &&
      a.from !== a.to &&
      int(a.item, 2) &&
      int(a.count, 3, 1)
    )
  )
    return false
  const f = m.freight
  return (
    f === null ||
    !!(
      f &&
      int(f.from, 4) &&
      int(f.to, 4) &&
      f.from !== f.to &&
      int(f.item, 2) &&
      int(f.count, 3, 1) &&
      int(f.side, 2) &&
      int(f.pay, 300, 1) &&
      int(f.bonus, 100, 1) &&
      time(f.due) &&
      f.due <= m.clock + 300
    )
  )
}

const hour = (clock) => (Math.floor(clock / 60) + 9) % 24
const night = (clock) => hour(clock) < 6 || hour(clock) >= 18
const story = (clock) => bulletins[Math.floor(clock / 120) % bulletins.length]
const turf = (save, d) =>
  Number(save.liberated.includes(d)) +
  Number(save.liberated.includes(d + 5)) +
  Number(save.liberated.includes(d + 10))
const money = (n) => '$' + n
const delta = (n) => (n > 0 ? '+' + n : String(n))
const until = (n) => Math.floor(Math.ceil(n) / 60) + ':' + String(Math.ceil(n) % 60).padStart(2, '0')
// A sealed parcel cannot also be traded. Reserve its place on the books until
// handoff, so accepting and cancelling a run cannot move the local bid price.
function available(m, d, i) {
  const f = m.freight
  const held = f && f.from === d && f.item === i ? f.count : 0
  return Math.max(0, m.supply[d][i] - held)
}

export function marketNews(save) {
  const [d, item, , line] = story(save.frequency.market.clock)
  return names[d] + ' needs ' + goods[item].toLowerCase() + '. ' + line
}

function local(save, d, clock) {
  const { market: m, power, ending } = save.frequency
  const [district, item, sponsor] = story(clock)
  const blocks = turf(save, d)
  const rush = d === district
  const partner = save.frequency.choices?.[d]
  const faction = rush ? sponsor : int(partner, 2) ? partner : blocks >= 2 ? 0 : locals[d]
  const open =
    !night(clock) || power[d] || !!blocks || !!m.owned[d] || faction === 1 || ending === 'underground'
  return { faction, rush, open, owned: m.owned[d], urge: rush ? item : (speciality[d] + 1) % 3, blocks }
}

// Physical market staff and the after-hours kiosk follow the same rules as prices.
export function marketMood(save, d) {
  const m = save.frequency.market
  const mood = local(save, d, m.clock)
  const item = goods[speciality[d]].toLowerCase()
  const line = !mood.open
    ? 'The shutters are down. The night kiosk still works.'
    : mood.rush
      ? story(m.clock)[3]
      : m.tills[d] || m.crates[d]
        ? 'You have a collection waiting behind the counter.'
        : mood.owned && m.duty[d] === 2
          ? 'The co-op is keeping our shelves full. Take a look.'
          : mood.owned
            ? 'Boss, the next shift starts on the hour.'
            : m.arrival?.to === d
              ? couriers[m.arrival.side] +
                ' dropped off ' +
                goods[m.arrival.item].toLowerCase() +
                ' from ' +
                names[m.arrival.from] +
                '. Check the new price.'
              : m.rep[mood.faction] <= -10
                ? 'Word travels fast. You’ll be paying a little extra here.'
                : m.rep[mood.faction] >= 10
                  ? 'We put you on the friends rate. Don’t tell the boss.'
                  : mood.blocks
                    ? 'The street is clear again. More deliveries, lower prices.'
                    : save.frequency.power[d]
                      ? 'Lights are back. The night crew can finally stay open.'
                      : 'We make our own ' + item + '. It fetches more across town.'
  return { ...mood, line }
}

function price(save, d, item, change = 0, clock = save.frequency.market.clock) {
  const { market: m, power, ending } = save.frequency
  const x = local(save, d, clock)
  const quantity = m.supply[d][item] + change
  const value =
    base[item] +
    Math.round((9 - quantity) * 0.8) +
    (x.urge === item ? (x.rush ? 7 : 2) : 0) -
    (item === speciality[d] ? 2 : 0) +
    (x.open ? 0 : 3) +
    (night(clock) && x.faction === 1 ? 2 : 0)
  const loyalty = clamp(Math.trunc(m.rep[x.faction] / 10), -2, 2)
  const tax = ending === 'syndicate' ? 2 : ending === 'commons' ? -1 : 0
  return Math.max(
    2,
    Math.max(3, value - Math.min(x.blocks, 2) - Number(power[d]) - Number(!!x.owned) - loyalty) + tax,
  )
}
// Quote the bid at the post-sale inventory. Buying one and selling it back always loses money.
const bid = (save, d, i) =>
  Math.max(1, price(save, d, i, 1) - 2 - (save.frequency.ending === 'syndicate' ? 2 : 0))

function output(save, d, clock) {
  const { market: m, power, ending } = save.frequency
  const x = local(save, d, clock)
  const rank = x.owned
  if (m.duty[d] === 1)
    return rank * (1 + Number(power[d])) * (night(clock) && ending === 'underground' ? 2 : 1)
  if (m.duty[d] === 2) return rank
  return (
    rank *
    (12 +
      x.blocks * 2 +
      (power[d] ? 5 : 0) +
      (x.rush ? 6 : 0) +
      (night(clock) ? (x.faction === 1 ? 5 : -3) : 0) +
      clamp(Math.trunc(m.rep[x.faction] / 10), -3, 3))
  )
}

const blocksApart = (a, b) =>
  Math.abs(districts[a][1] - districts[b][1]) + Math.abs(districts[a][2] - districts[b][2])

// Once a shift, another courier chooses between the same routes the player can run.
// Rook fills bare shelves. Echo follows calls for help. Prism chases the best margin.
function dispatch(save, clock) {
  const { market: m, power } = save.frequency
  const turn = Math.floor(clock / 60)
  const side = [0, 2, 1][turn % 3]
  const markets = names.map((_, d) => local(save, d, clock))
  const quotes = names.map((_, d) => goods.map((_, i) => price(save, d, i, 0, clock)))
  let best = 0
  m.arrival = null
  for (let from = 0; from < 5; from++) {
    for (let to = 0; to < 5; to++) {
      if (to === from) continue
      const dest = markets[to]
      const cost =
        blocksApart(from, to) * 0.25 +
        (dest.open ? 0 : 2) -
        (dest.blocks + markets[from].blocks) * 0.5 -
        Number(power[to])
      for (let item = 0; item < 3; item++) {
        const shelf = m.supply[to][item]
        const count = Math.min(available(m, from, item) - 3, 10 - shelf, side === 2 ? 3 : 2)
        if (count <= 0) continue
        const margin = quotes[to][item] - quotes[from][item]
        const demand = dest.urge === item ? (dest.rush ? 10 : 2) : 0
        const score =
          (side === 0
            ? 7 - shelf + demand * 0.35
            : side === 1
              ? demand + (dest.faction === 1 ? 3 : 0) + margin * 0.2
              : margin - 2) - cost
        if (score <= best) continue
        best = score
        m.arrival = { from, to, item, side, count }
      }
    }
  }
  if (!m.arrival) return
  const { from, to, item, count } = m.arrival
  m.supply[from][item] -= count
  m.supply[to][item] += count
}

function shift(save, clock) {
  const { market: m, power } = save.frequency
  let support = 0
  for (const [d, row] of m.supply.entries()) {
    const x = local(save, d, clock)
    const coop = x.owned && m.duty[d] === 2
    for (const [i, stock] of row.entries()) {
      const goal =
        (speciality[d] === i ? 12 : 6) + Number(power[d]) + x.blocks - (x.urge === i ? (x.rush ? 4 : 1) : 0)
      const movement = stock < goal ? (x.open ? 2 : 1) : stock > goal ? -1 : 0
      row[i] = clamp(stock + movement + (coop ? x.owned : 0), 0, LIMIT)
    }
    if (!x.owned) continue
    const amount = output(save, d, clock)
    if (coop) support += amount
    else if (m.duty[d] === 1) m.crates[d] = Math.min(15, m.crates[d] + amount)
    else m.tills[d] = Math.min(600, m.tills[d] + amount)
  }
  m.rep[0] = Math.min(100, m.rep[0] + support)
  dispatch(save, clock)
}

export function marketTick(save, dt) {
  if (!Number.isFinite(dt) || dt <= 0) return
  const m = save.frequency.market
  const was = Math.floor(m.clock / 60)
  m.clock += dt
  const now = Math.floor(m.clock / 60)
  if (now === was) return
  for (let h = was; h < now; h++) shift(save, h * 60)
  if (Math.floor(was / 2) !== Math.floor(now / 2)) {
    const [d, item] = story(m.clock)
    return names[d] + ' · ' + goods[item] + ' wanted'
  }
}

// Post one job for the largest local shortage and another along a different route.
// A shipper fronts their cargo. Even empty pockets and empty shelves cannot strand a player.
function offers(save, from) {
  const { market: m, ending } = save.frequency
  const lot = m.supply[from]
  const routes = []
  const seed = Math.floor(m.clock / 120) + from + m.runs
  for (let to = 0; to < 5; to++) {
    if (to === from) continue
    const x = local(save, to, m.clock)
    const need = m.supply[to]
    const item = x.rush
      ? x.urge
      : goods.map((_, i) => i).sort((a, b) => lot[b] - need[b] - lot[a] + need[a])[0]
    const priority = (x.rush ? 24 : 0) + Math.max(0, lot[item] - need[item]) + ((seed + to * 3) % 7)
    routes.push({ to, item, priority, x })
  }
  return routes
    .sort((a, b) => b.priority - a.priority)
    .slice(0, 2)
    .map(({ to, item, x }, i) => {
      const side = i ? (routes[0].x.faction + 1 + (seed % 2)) % 3 : x.faction
      const length = blocksApart(from, to)
      const count = clamp(lot[item], 1, 3)
      const pay =
        42 +
        length * 3 +
        (side === 2 ? 24 : 0) +
        (x.rush ? 18 : 0) +
        (night(m.clock) && side === 1 ? 16 : 0) +
        clamp(Math.trunc(m.rep[side] / 2), -12, 22) +
        (ending === 'syndicate' ? 24 : 0)
      const bonus = side === 1 ? 40 : 25
      return { from, to, side, item, count, pay, bonus, due: m.clock + 58 + length * 7 }
    })
}

export function marketTarget(save) {
  return save.frequency?.market?.freight?.to ?? null
}
export function marketSummary(save) {
  const m = save.frequency?.market
  const f = m?.freight
  if (!f) return ''
  return (
    goods[f.item] +
    ' → ' +
    names[f.to] +
    (f.due > m.clock ? ' · Bonus ' + until(f.due - m.clock) : ' · Deliver')
  )
}

const ready = (m, cost) => cost.every((n, i) => m.stock[i] >= n)
const remove = (m, cost) =>
  cost.forEach((n, i) => {
    m.stock[i] -= n
  })
const needs = (cost) =>
  cost
    .map((n, i) => (n ? n + ' ' + goods[i].toLowerCase() : ''))
    .filter(Boolean)
    .join(' · ')
function plan(m, i) {
  const [key, name, effect, baseCost] = recipes[i]
  const rank = m.mods[key]
  return { key, name, effect: effect(Math.min(3, rank + 1)), rank, cost: baseCost.map((n) => n * (rank + 1)) }
}
function deed(save, d) {
  const { market: m, power } = save.frequency
  const rank = m.owned[d]
  const fee = [135, 200, 340, 0][rank] - turf(save, d) * 10 - (power[d] ? 15 : 0)
  const cost = rank ? [rank, rank, rank] : [0, 0, 0]
  return { fee, cost, rank }
}
const counts = (save, d) =>
  save.frequency.ending === 'commons' ? [0, 1, 2, 3, 4].filter((i) => save.frequency.market.owned[i]) : [d]
const rival = (side) => (side === 2 ? 0 : 2)
const payout = (m, f) => f.pay + (f.due > m.clock ? f.bonus : 0)
const gain = (m, side, n) => clamp(m.rep[side] + n, -100, 100) - m.rep[side]
const signed = (m, side, n) => {
  const change = gain(m, side, n)
  m.rep[side] += change
  return delta(change)
}

export function marketAction(save, d, cmd) {
  const m = save.frequency.market
  const result = (tab, message = '') => ({ tab, message })
  if (!int(d, 4) || typeof cmd !== 'string') return result('jobs', 'No market here')
  if (Object.hasOwn(tabs, cmd)) return result(cmd)
  if (/^take[01]$/.test(cmd) && !m.freight) {
    const f = offers(save, d)[Number(cmd[4])]
    m.freight = f
    return result('jobs', 'Loaded · ' + names[f.to])
  }
  const f = m.freight
  if (cmd === 'cancel' && f) {
    // The shipper picks up the parcel. It never enters the player's crafting bag.
    m.freight = null
    return result('jobs', 'Cargo returned')
  }
  if ((cmd === 'deliver' || cmd === 'divert') && f && d === f.to) {
    const divert = cmd === 'divert'
    const side = divert ? rival(f.side) : f.side
    const amount = divert ? Math.floor(f.pay * 0.7) : payout(m, f)
    const row = m.supply[d]
    m.supply[f.from][f.item] = Math.max(0, m.supply[f.from][f.item] - f.count)
    row[f.item] = Math.min(LIMIT, row[f.item] + f.count + (divert ? 2 : 0))
    const change = signed(m, side, divert ? 8 : 5)
    signed(m, divert ? f.side : rival(side), divert ? -7 : -2)
    m.runs++
    save.coins += amount
    m.freight = null
    return result('jobs', money(amount) + ' received · ' + groups[side] + ' ' + change)
  }
  if (/^(buy|sell)[012]$/.test(cmd)) {
    const i = Number(cmd.at(-1))
    const buy = cmd.startsWith('buy')
    const cost = buy ? price(save, d, i) : bid(save, d, i)
    const row = m.supply[d]
    if (buy && (save.coins < cost || !available(m, d, i) || m.stock[i] >= BAG))
      return result('trade', 'Cannot buy this item')
    if (!buy && (!m.stock[i] || row[i] >= LIMIT)) return result('trade', 'Cannot sell this item')
    const count = buy ? 1 : -1
    row[i] -= count
    m.stock[i] += count
    save.coins -= count * cost
    return result('trade', goods[i] + ' ' + delta(count) + ' · ' + (buy ? '−' : '+') + money(cost))
  }
  if (/^make[0-3]$/.test(cmd)) {
    const p = plan(m, Number(cmd[4]))
    if (p.rank === 3 || !ready(m, p.cost)) return result('craft', 'Check your supplies')
    remove(m, p.cost)
    m.mods[p.key]++
    return result('craft', p.name + ' · Rank ' + (p.rank + 1))
  }
  if (cmd === 'deed') {
    const { fee, cost, rank } = deed(save, d)
    if (rank === 3 || save.coins < fee || !ready(m, cost))
      return result('shop', 'Check your funds and supplies')
    save.coins -= fee
    remove(m, cost)
    m.owned[d]++
    return result('shop', rank ? 'Shop upgraded' : marketNames[d] + ' is yours')
  }
  if (/^duty[0-2]$/.test(cmd) && m.owned[d]) {
    m.duty[d] = Number(cmd[4])
    return result('shop', modes[m.duty[d]] + ' shift')
  }
  if (cmd === 'collect' && m.owned[d]) {
    let cash = 0,
      stock = 0
    for (const i of counts(save, d)) {
      const item = speciality[i]
      const units = Math.min(BAG - m.stock[item], m.crates[i])
      m.stock[item] += units
      m.crates[i] -= units
      stock += units
      cash += m.tills[i]
      m.tills[i] = 0
    }
    save.coins += cash
    return result('shop', money(cash) + ' · ' + stock + ' materials collected')
  }
  return result('jobs', 'That offer is unavailable')
}

const button = (cmd, text, extra = '', disabled = false, cls = 'row') =>
  '<button class="' +
  cls +
  '" data-do="trade-' +
  cmd +
  '"' +
  (disabled ? ' disabled' : '') +
  '>' +
  text +
  (extra ? '<span>' + extra + '</span>' : '') +
  '</button>'
const note = (text) => '<p class="tiny">' + text + '</p>'
const shiftName = (m) => (night(m.clock) ? 'Night shift' : 'Day shift')
const meters = (n) =>
  '<i class="mx-rank" aria-label="Level ' +
  n +
  ' of 3">' +
  [1, 2, 3].map((i) => '<i' + (n >= i ? ' class="built"' : '') + '></i>').join('') +
  '</i>'
// Original workshop silhouettes stay legible at inventory scale.
const symbols = [
  '<ellipse cx="10" cy="12" rx="7" ry="9"/><ellipse cx="10" cy="12" rx="3" ry="4"/><path d="M10 3h4a7 9 0 0 1 0 18h-4m7-3h5"/>',
  '<path d="m3 9 5-6h9l5 6-10 12zM3 9h19M8 3l4 18 5-18"/>',
  '<path d="m4 7 10-4 7 4-11 5zM4 7v11l6 3 11-5V7m-11 5v9m0-5 11-5M4 11l6 5"/>',
]
const stamp = (item, n) =>
  '<span><svg class="mx-chip mx-' +
  item +
  '" viewBox="0 0 24 24" aria-hidden="true">' +
  symbols[item] +
  '</svg>' +
  goods[item] +
  ' <strong>' +
  n +
  '</strong></span>'

function jobsPanel(save, d) {
  const m = save.frequency.market
  const f = m.freight
  if (f) {
    const onTime = f.due > m.clock
    const partner = rival(f.side)
    const sponsor = groups[f.side],
      other = groups[partner]
    const extra = clamp(LIMIT - m.supply[d][f.item] - f.count, 0, 2)
    const terms = extra
      ? ' will add ' +
        extra +
        (extra === 1 ? ' unit' : ' units') +
        ' to the shelves if you break your deal with '
      : ' wants you to break your deal with '
    const label = '<div class="sub">On board · ' + goods[f.item] + ' × ' + f.count + '</div>'
    if (d === f.to)
      return (
        label +
        '<div class="mx-story"><b>Who gets the shipment?</b>' +
        '<p>' +
        other +
        terms +
        sponsor +
        '.</p></div>' +
        button('deliver', 'Honor the deal', money(payout(m, f))) +
        note(sponsor + ' ' + delta(gain(m, f.side, 5)) + ' · ' + other + ' ' + delta(gain(m, partner, -2))) +
        button('divert', 'Switch to ' + other, money(Math.floor(f.pay * 0.7))) +
        note(other + ' ' + delta(gain(m, partner, 8)) + ' · ' + sponsor + ' ' + delta(gain(m, f.side, -7)))
      )
    return (
      label +
      '<div class="mx-story"><b>' +
      names[f.to] +
      ' · ' +
      marketNames[f.to] +
      '</b>' +
      '<p>Take the parcel to this market and open Jobs. ' +
      sponsor +
      ' pays ' +
      money(f.pay) +
      (onTime
        ? ' plus ' + money(f.bonus) + ' if you arrive in ' + until(f.due - m.clock) + '.'
        : '. You missed the bonus, but the base pay is safe.') +
      '</p></div>' +
      button('cancel', 'Return cargo', 'No pay')
    )
  }
  return (
    '<div class="mx-story"><b>' +
    names[story(m.clock)[0]] +
    ' needs ' +
    goods[story(m.clock)[1]].toLowerCase() +
    '</b><p>' +
    story(m.clock)[3] +
    '</p></div>' +
    offers(save, d)
      .map((o, i) =>
        button(
          'take' + i,
          '<div>To ' +
            names[o.to] +
            '<small>' +
            groups[o.side] +
            ' · ' +
            goods[o.item] +
            ' × ' +
            o.count +
            '</small></div>',
          money(o.pay) + '<small>+' + money(o.bonus) + ' in ' + until(o.due - m.clock) + '</small>',
        ),
      )
      .join('') +
    note('Pick a run. Carry the parcel to the marked market and open Jobs to get paid. No deposit.')
  )
}

function tradePanel(save, d) {
  const m = save.frequency.market
  const x = local(save, d, m.clock)
  const best = []
  for (let i = 0; i < 3; i++) {
    if (!available(m, d, i) || save.coins < price(save, d, i)) continue
    for (let to = 0; to < 5; to++) {
      if (d === to || m.supply[to][i] === LIMIT) continue
      const profit = bid(save, to, i) - price(save, d, i)
      if (profit > 0) best.push({ profit, to, i })
    }
  }
  const deal = best.sort((a, b) => b.profit - a.profit)[0]
  const a = m.arrival
  const receipt = a
    ? couriers[a.side] +
      ' moved ' +
      a.count +
      ' ' +
      goods[a.item].toLowerCase() +
      ' · ' +
      names[a.from] +
      ' → ' +
      names[a.to]
    : ''
  const tip = deal
    ? names[deal.to] +
      ' pays ' +
      money(deal.profit) +
      ' above our price for ' +
      goods[deal.i].toLowerCase() +
      ' right now.'
    : marketNews(save)
  return (
    '<div class="mx-exchange">' +
    goods
      .map((name, i) => {
        const ask = price(save, d, i),
          sell = bid(save, d, i)
        const stock = available(m, d, i)
        return (
          '<div><div><b>' +
          name +
          '</b><small>' +
          stock +
          ' left</small></div>' +
          button('buy' + i, 'Buy', money(ask), !stock || save.coins < ask || m.stock[i] >= BAG) +
          button('sell' + i, 'Sell', money(sell), !m.stock[i] || m.supply[d][i] >= LIMIT) +
          '</div>'
        )
      })
      .join('') +
    '</div>' +
    note(
      goods[speciality[d]] +
        ' supplier · ' +
        groups[x.faction] +
        ' / ' +
        (x.open ? 'Staffed' : 'Night kiosk · surcharge'),
    ) +
    note(tip) +
    (receipt ? '<small class="mx-feed">' + receipt + '</small>' : '')
  )
}

function craftPanel(m) {
  return (
    recipes
      .map((_, i) => {
        const { rank, name, effect, cost } = plan(m, i)
        return button(
          'make' + i,
          '<div>' + name + meters(rank) + '<small>' + effect + '</small></div>',
          rank === 3 ? 'Max' : needs(cost),
          rank === 3 || !ready(m, cost),
        )
      })
      .join('') + note('Craft here to equip a permanent upgrade. Buy missing materials under Trade.')
  )
}

function shopPanel(save, d) {
  const { market: m, power, ending } = save.frequency
  const { rank, fee, cost } = deed(save, d)
  const upgrade =
    rank === 3
      ? ''
      : button(
          'deed',
          rank ? 'Upgrade shop' : 'Buy shop',
          money(fee) + (rank ? '<small>' + needs(cost) + '</small>' : ''),
          save.coins < fee || !ready(m, cost),
        )
  const name = '<div class="sub">' + (rank ? 'Shop level ' + rank : 'For sale') + meters(rank) + '</div>'
  if (!rank)
    return (
      name +
      '<div class="mx-story"><b>Run a neighborhood shop</b>' +
      '<p>Sell goods for cash, reclaim ' +
      goods[speciality[d]].toLowerCase() +
      ' for your kit, or restock the block ' +
      'for Common Thread. A shift ends every minute you play.</p></div>' +
      upgrade +
      note(
        'Power saves $15. Each liberated block saves $10. Current savings · ' +
          money(Number(power[d]) * 15 + turf(save, d) * 10),
      )
    )
  const sites = counts(save, d)
  const cash = sites.reduce((sum, i) => sum + m.tills[i], 0)
  const units = sites.reduce((sum, i) => sum + m.crates[i], 0)
  const o = output(save, d, m.clock)
  const sales = Math.min(600 - m.tills[d], o)
  const amount = Math.min(15 - m.crates[d], o)
  const next = [
    sales ? money(sales) + ' to the till' : 'Till full · collect cash',
    amount
      ? amount + ' ' + goods[speciality[d]].toLowerCase() + ' to the shelf'
      : 'Shelf full · collect goods',
    '+' + Math.min(o, 100 - m.rep[0]) + ' Common Thread · shelves restocked',
  ][m.duty[d]]
  return (
    name +
    '<div class="tabs mx-duty">' +
    modes.map((v, i) => button('duty' + i, v, '', false, i === m.duty[d] ? 'on' : '')).join('') +
    '</div><div class="mx-story"><b>In ' +
    until(60 - (m.clock % 60)) +
    ' · ' +
    next +
    '</b><p>Change the next shift above. Each store holds $600 and 15 materials.</p></div>' +
    button(
      'collect',
      ending === 'commons' ? 'Collect all shops' : 'Collect',
      money(cash) + ' · ' + units + ' materials',
      !cash && !units,
    ) +
    upgrade +
    note('Power and liberated blocks raise sales. Upgrade to multiply output.')
  )
}

export function marketPanel(save, d, tab = 'jobs') {
  if (!int(d, 4)) return ''
  if (!Object.hasOwn(tabs, tab)) tab = 'jobs'
  const { market: m, ending } = save.frequency
  const effects = {
    commons: 'City co-op · cheaper supplies and shared collections',
    underground: 'Free airwaves · all-night service and double night salvage',
    syndicate: 'Crown contract · +$24 per run, $2 levy per purchase',
  }
  return (
    '<div class="mx">' +
    '<div class="mx-ledger"><b>' +
    money(save.coins) +
    '</b>' +
    goods.map((_, i) => stamp(i, m.stock[i])).join('') +
    '</div>' +
    '<div class="tabs mx-nav">' +
    Object.entries(tabs)
      .map(([id, title]) => button(id, title, '', false, id === tab ? 'on' : ''))
      .join('') +
    '</div>' +
    (tab === 'jobs'
      ? jobsPanel(save, d)
      : tab === 'craft'
        ? craftPanel(m)
        : tab === 'trade'
          ? tradePanel(save, d)
          : shopPanel(save, d)) +
    '<div class="mx-status">' +
    shiftName(m) +
    ' · ' +
    m.runs +
    (m.runs === 1 ? ' run' : ' runs') +
    '<span>' +
    ['Thread', 'Radio', 'Crown'].map((v, i) => v + ' ' + delta(m.rep[i])).join(' · ') +
    '</span>' +
    (Object.hasOwn(effects, ending) ? '<small>' + effects[ending] + '</small>' : '') +
    '</div></div>'
  )
}
