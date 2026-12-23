import { mailScore } from './windways.js'
import {
  bands,
  names,
  chapters,
  hubs,
  hasBackers,
  tapeLines,
  neighborhoods,
  canSign,
  proof,
  skillPoints,
} from './frequency.js'
import { marketNames, marketNews, marketSummary, marketMood } from './market.js'
import { relayInfo, relayHint } from './tuning.js'
import { dist } from './city.js'

export const intro = [
  'I ran five hundred copies this morning. Every address came out blank. Then Momo found the ink, humming inside a radio down the block.',
  'Hear that whine under my voice? Crownline bought the silence between stations. Even our names have to rent a little space there now.',
  'I used to ride this route by smell. Fresh bread, printer’s ink, river mud. Now every door smells like new plastic. I need a courier I can trust.',
  'I drew that crown on a napkin. They put it on everything, right over the shop names. I saved one clean plate. I want my name off it.',
  'My dad laid the first cable under this river. Half the city came to his funeral. The other half kept the calls going. We’ve got one channel left.',
]
export const ready = [
  'Look at that. The ink’s back. But only one name fits on the masthead. Who do you want delivering the first edition?',
  'Momo pulled a list of every voice they cut from the air. Where should we send the master tape?',
  'You got through. I’ll ride at dawn. What goes in the panniers?',
  'That last billboard faces the whole waterfront. Momo can make it say anything. What do we put up there?',
  'Five transmitters. One channel. Momo’s been holding the switch down for an hour. Choose who gets the air before his arm falls off.',
]
export const missing = [
  '',
  'There’s a hole in my recording. Find one lost tape, fly a mail run, finish a tunnel or catch a signal up on Skyline Trail.',
  'A shortcut won’t convince the riders. Craft an upgrade, open a shop, run a delivery or win back a block first.',
  'I need proof the new signs are a forgery. Record a place in Philadelphia or clear a tunnel. Two safe blocks or three lost tapes will also do.',
]
export const waiting = (act) =>
  'I heard your signal. Fix the line back in ' + neighborhoods[act] + ' and I’ll be ready.'
export const archive = [
  'Some voices are still out there. Find the five lost tapes to complete the archive.',
  'Momo plays the five tapes together. A sixth voice, almost too quiet to hear, reads your name.',
]
const replies = [
  ['Print the tenants’ names', 'Send an unsigned edition', 'Take the agency’s offer'],
  ['Return it to the speakers', 'Broadcast it tonight', 'Trade it for airtime'],
  ['Tools for the strike', 'An unmarked antenna', 'Paid rush orders'],
  ['Every owner’s signature', 'A frequency and a time', 'A single gold crown'],
  ['Give each block a vote', 'Open a midnight station', 'Sign the city contract'],
]
export const effects = [
  [
    'The press runs in shifts. Neighbors bring their own paper.',
    'Free copies are turning up in collars and coat pockets.',
    'Crownline paid for the ink. The front page is theirs.',
  ],
  [
    'One by one, the callers take their own voices home.',
    'Every receiver on the line is humming the same tune.',
    'The station has its first sponsor. And its first time limit.',
  ],
  [
    'The shutter crews have their tools. Nobody walks home alone.',
    'There’s a new antenna under the bridge. Don’t look straight at it.',
    'Every rush order pays double. The free route closes on Sunday.',
  ],
  [
    'You can read a hundred names all the way from the docks.',
    'No logo. Just 88.8 at midnight. The lights come on one by one.',
    'Wynn took their name off the drawing. The crown stayed.',
  ],
  [
    'Iris leaves the studio keys on a nail outside the print shop. Every morning someone new walks in. Your shops now share their tills and the cooperative cuts its prices.',
    'At midnight, every silent radio in the city starts to laugh. Kit gives Momo the first song. Markets stay open after dark and night salvage doubles.',
    'The new agency tower looks great from the river. On the first floor, Rue pays to hear her own weather report. Contracts pay more. Independent goods cost more, too.',
  ],
]
const epilogue = ['A city of keys', 'The midnight choir', 'A name above the river']
const sub = (v) => '<div class="sub">' + v + '</div>'
const tiny = (v) => '<p class="tiny">' + v + '</p>'
const action = (id, title, suffix = '', cls = 'row', disabled = false) =>
  '<button data-do="air-' +
  id +
  '" class="' +
  cls +
  '"' +
  (disabled ? ' disabled' : '') +
  '>' +
  title +
  (suffix ? '<span>' + suffix + '</span>' : '') +
  '</button>'
const two = (...rows) => '<div class="grid">' + rows.join('') + '</div>'
const leave = (name = 'Back to street') => action('leave', name, '', 'back')
const title = (i) => 'Chapter ' + (i + 1) + ' &nbsp; / &nbsp; ' + chapters[i]
const next = (i) => (i === 4 ? 'Return to the city' : 'Find ' + names[i + 1] + ' in ' + neighborhoods[i + 1])
const signed = (n) => (n > 0 ? '+' + n : '' + n)
const desk = () => action('market', 'Market & workshop', 'Trade · Craft')
const goodsText = ['Materials +2 each', 'Copper +3 · Full charge', 'Cash +$165']
// What this person says right now. The screen and the recording both read it from here.
export function lineFor(s, d) {
  const f = s.save.frequency
  const active = f.act === d
  if (active && f.power[d] && !proof(s.save, d)) return missing[d]
  if (active) return canSign(s.save, d) ? ready[d] : intro[d]
  return f.choices[d] >= 0 ? effects[d][f.choices[d]] : waiting(f.act)
}
export function conversation(s, q) {
  const f = s.save.frequency,
    d = q.d
  const sign = canSign(s.save, d),
    active = f.act === d
  const rumor = marketMood(s.save, d).line
  let text = lineFor(s, d)
  const need = active && f.power[d] && !proof(s.save, d)
  if (active && d > 0 && !need) text = '<small>' + effects[d - 1][f.choices[d - 1]] + '</small>' + text
  const locked = d === 4 && sign && bands.some((_, i) => !hasBackers(f, i))
  const choices = sign
    ? replies[d]
        .map((a, i) => action('offer-' + i, a, bands[i], 'row', d === 4 && !hasBackers(f, i)))
        .join('') +
      (locked
        ? tiny('A station needs a local backer, +10 reputation or all five tapes to take the channel.')
        : '')
    : active && !f.power[d]
      ? action('story', 'Tune the street relay', '21 m north', 'start')
      : active && d === 1
        ? action('story', 'Find a lost tape', 'Across the street', 'start') +
          action('trail', 'Try Skyline Trail', 'Ridge signal')
        : active && d === 2
          ? action('market', 'Craft an upgrade', 'Workshop', 'start')
          : active && d === 3
            ? action('metro', 'Trace a public signal', 'Philadelphia', 'start') +
              action('below-3', 'Search the tunnels', 'Radio Underground')
            : ''
  return [
    active ? title(d) : marketNames[d],
    names[d],
    '<p class="voice">' +
      text +
      '</p>' +
      (!sign && !need ? tiny(rumor) : '') +
      choices +
      (need && d === 2 ? '' : desk(q)) +
      leave(),
    'over air-talk',
  ]
}
export function confirmSide(s, q, i) {
  const d = q.d,
    f = s.save.frequency
  return [
    title(d),
    replies[d][i],
    '<p>' +
      effects[d][i] +
      '</p>' +
      sub('Local control · ' + bands[i]) +
      tiny(
        bands[i] +
          ' +16 &nbsp; / &nbsp; ' +
          bands[(i + 2) % 3] +
          ' −7 &nbsp; / &nbsp; ' +
          goodsText[i] +
          (i === 2 ? '' : ' · $75'),
      ) +
      (d === 4 ? '<p>This decides who controls the channel. You can keep exploring afterward.</p>' : '') +
      action('sign-' + i, d === 4 ? 'Go on air' : 'Make the deal', '', 'start') +
      action('talk', 'Reconsider', '', 'back'),
    'over air-talk',
  ]
}
export function report(s, d) {
  const f = s.save.frequency,
    i = f.choices[d]
  if (d === 4)
    return [
      'The Last Frequency  /  ' + bands[i],
      epilogue[i],
      '<p>' +
        effects[4][i] +
        '</p>' +
        tiny(archive[Number(f.tapes.every(Boolean))]) +
        action('leave', 'Keep exploring', '', 'start') +
        action('log', 'City log', 'Reputation & skills'),
      'over air-ending ending-' + i,
    ]
  return [
    'Chapter ' + (d + 1) + ' complete  /  +100 XP',
    bands[i],
    '<p>' +
      effects[d][i] +
      '</p>' +
      sub(next(d)) +
      action('story', 'Follow the signal', 'On foot or by car', 'start') +
      action('ride-' + (d + 1), 'Take the El', neighborhoods[d + 1]) +
      leave(),
    'over air-talk',
  ]
}
export function tuningPage(s, q, hint = false) {
  const f = s.save.frequency,
    d = q.d,
    state = f.dials[d],
    live = f.power[d]
  const info = relayInfo(d, state)
  const buttons =
    '<div class="gears">' +
    info.labels.map((label, i) => action('rotate-' + i, label, '', 'dial')).join('') +
    '</div>'
  return [
    neighborhoods[d] + '  /  ' + (live ? 'On air' : 'Off air'),
    live ? 'Signal restored' : 'Align the dials',
    live
      ? '<p>' +
        (d === f.act
          ? 'The line is clear. ' + names[d] + ' is waiting at the shop.'
          : 'This relay powers the night shift and a stop on the El.') +
        '</p>' +
        action('story', d === f.act ? 'Return to ' + names[d] : 'Follow the signal', '', 'start') +
        action('station', 'Travel & tunnels', 'The El') +
        action('post', 'Air mail', mailScore(s.save, d))
      : '<p>' +
        info.detail +
        '</p>' +
        buttons +
        (hint ? sub('Try ' + ['A', 'B', 'C'][relayHint(d, state)] + ' next') : '') +
        two(action('hint', 'Hint'), action('reset', 'Reset')) +
        tiny('Tap a dial or press 1, 2 or 3 to turn it. Green means aligned.'),
    'over air-talk tuning',
  ]
}
export function tapePage(s, d) {
  const n = s.save.frequency.tapes.filter(Boolean).length
  return [
    'Lost recording  /  ' + n + ' of 5',
    neighborhoods[d],
    '<p>' +
      tapeLines[d] +
      '</p>' +
      sub('Archive · +50 XP') +
      (n === 5
        ? '<p>The five tapes together play a sixth voice, almost too quiet to hear. It’s Momo, reading your name.</p>'
        : action('tape', 'Track the next tape')) +
      leave(),
    'over air-talk',
  ]
}
export function transitPage(s, d) {
  const f = s.save.frequency
  const cleared = f.below?.cleared || []
  return [
    'The El   /   ' + neighborhoods[d],
    'Next stop',
    tiny('Travel between discovered stops or ride to the next broadcast. Freight rides with you.') +
      two(
        ...hubs
          .filter((h) => h.d !== d)
          .map((h) =>
            action(
              'ride-' + h.d,
              neighborhoods[h.d],
              f.power[h.d] ? 'On air' : '',
              'row',
              !(f.found[h.d] || h.d === f.act),
            ),
          ),
      ) +
      sub('Below the line') +
      action('below-' + d, 'Enter the tunnels', cleared.filter(Boolean).length + ' / 3') +
      sub('Beyond the city') +
      two(action('trail', 'Skyline Trail', 'Glide'), action('metro', 'Philadelphia', 'Fly')) +
      tiny(
        'Return from either region through Pause. Take a ridge signal or discover a place to bring supplies back to the city.',
      ) +
      leave(),
    'still air-book',
  ]
}
export function logPage(s) {
  const f = s.save.frequency,
    m = f.market,
    i = f.act,
    points = skillPoints(f)
  const steps = ['Sprint', 'Salvage', 'Pulse']
  const goal =
    i === 5
      ? 'Keep the shops running or search for hidden recordings.'
      : !f.met[i]
        ? 'Meet ' + names[i] + ' at ' + marketNames[i] + '.'
        : !f.power[i]
          ? 'Align the radio dials just north of ' + marketNames[i] + '.'
          : !proof(s.save)
            ? [
                '',
                'Recover one lost tape, complete an air route, clear a tunnel or find a ridge signal.',
                'Earn Sol’s trust. Craft an upgrade, run a delivery, open a shop or win a block.',
                'Visit a Philadelphia landmark, clear a tunnel, win two blocks or collect three tapes.',
              ][i]
            : 'Return to ' + names[i] + ' to decide who takes the local signal.'
  const cargo = marketSummary(s.save)
  return [
    'The Last Frequency  /  ' + (i === 5 ? 'On air' : 'Chapter ' + (i + 1)),
    i === 5 ? epilogue[f.choices[4]] : chapters[i],
    '<p>' +
      goal +
      '</p>' +
      two(
        action('story', 'Track story', '', 'row', i === 5),
        action('tape', 'Lost tapes', f.tapes.filter(Boolean).length + '/5', 'row', f.tapes.every(Boolean)),
      ) +
      (cargo ? action('cargo', 'Track delivery', cargo) : '') +
      sub('Skills  /  ' + f.xp + ' XP  ·  ' + points + ' to spend') +
      '<div class="gears">' +
      steps
        .map((n, j) =>
          action('skill-' + j, n + ' ' + magnitude(f.skills[j]), '', 'dial', !points || f.skills[j] >= 3),
        )
        .join('') +
      '</div>' +
      tiny(
        'Sprint increases speed. Salvage finds extra parts. Pulse improves damage and shortens the scan cooldown. Earn a point every 100 XP.',
      ) +
      sub('Reputation') +
      '<div class="standing">' +
      bands.map((name, i) => '<span>' + name + ' <b>' + signed(m.rep[i]) + '</b></span>').join('') +
      '</div>' +
      sub('Markets  /  ' + m.owned.filter(Boolean).length + ' owned') +
      tiny(marketNews(s.save)) +
      two(
        ...hubs.map(({ d }) =>
          action(
            'pin-' + d,
            marketNames[d],
            f.choices[d] >= 0 ? bands[f.choices[d]] : Math.round(dist(s.p, hubs[d].shop)) + ' m',
          ),
        ),
      ) +
      sub('Air mail  /  ' + hubs.filter((h) => f.mail?.[h.d]).length + ' of 5') +
      tiny('Visit any powered relay to fly its route as Momo.') +
      two(
        ...hubs.map(({ d }) =>
          action('relay-' + d, neighborhoods[d], f.power[d] ? mailScore(s.save, d) : 'Offline'),
        ),
      ) +
      sub('Archive') +
      tiny(
        'Hold jump as Momo to fly. Pulse to reveal tapes. Enter a red turf circle on foot to fight for a block. A powered district starts the fight with full Hype.',
      ) +
      (f.tapes.some(Boolean)
        ? f.tapes.map((v, d) => (v ? tiny(neighborhoods[d] + ' · ' + tapeLines[d]) : '')).join('')
        : '') +
      (f.ending ? action('ending', 'Replay ending', bands[f.choices[4]]) : '') +
      leave(),
    'still air-book',
    true,
  ]
}
function magnitude(x) {
  return x === 3 ? 'MAX' : x + '/3'
}
export function airMap(s) {
  const f = s.save.frequency,
    battle = s.roamMode === 'fight'
  const cargo = marketSummary(s.save)
  const close = hubs.filter((h) => f.found[h.d]).sort((a, b) => dist(a, s.p) - dist(b, s.p))[0] || hubs[0]
  return [
    'The Last Frequency  /  ' + s.save.liberated.length + ' of 15 blocks',
    'City map',
    '<div class="air-atlas"><canvas id="map" width="660" height="660"></canvas><div>' +
      tiny('Gold · relay &nbsp; Mint · shop &nbsp; Red · rivals<br>Tap a street to set a waypoint.') +
      action('leave', 'Back to play', '', 'start') +
      action('log', 'City log', skillPoints(f) ? skillPoints(f) + ' skill points' : 'Journal') +
      action('story', 'Track story', f.act < 5 ? names[f.act] : 'Complete', 'row', f.act === 5) +
      (cargo ? action('cargo', 'Track parcel', cargo) : '') +
      action('station-' + close.d, 'Travel & tunnels', 'The El', 'row', battle || !!s.mail || !!s.errand) +
      action('turf', 'Nearest rival', 'Battle', 'row', battle || !s.eventsAt.length) +
      '</div></div>',
    'still air-book city-map',
    true,
  ]
}
