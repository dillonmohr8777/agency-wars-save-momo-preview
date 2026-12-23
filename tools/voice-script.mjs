// Collects every line a character, narrator or announcer says, straight from the
// game's own tables. The recording job, the build and the coverage test all use it.
import { story, gigs } from '../src/story.js'
import { reels, radio } from '../src/reels.js'
import { intro, ready, effects, missing, waiting, archive } from '../src/frequency-ui.js'
import { names, tapeLines } from '../src/frequency.js'
import { riders } from '../src/runners.js'
import { routes } from '../src/windways.js'
import { announcer, fightTips, homecoming, premise, trailhead } from '../src/calls.js'
import { lineId, roleOf, briefer } from '../src/voice.js'

export function script() {
  const lines = new Map()
  const add = (where, name, text, limit) => {
    if (!text) return
    const id = lineId(name, text)
    const old = lines.get(id)
    if (old && (old.text !== text || old.role !== roleOf(name))) throw Error('Voice id collision ' + id)
    if (old) return
    lines.set(id, { id, role: roleOf(name), text, where, ...(limit ? { limit } : {}) })
  }
  for (const job of story) {
    add('brief', briefer(job.contact), job.brief)
    add('radio', briefer(job.contact), radio[job.id - 1])
    add('wrap', 'Narrator', job.wrap)
  }
  add('radio', briefer(story[0].contact), trailhead)
  add('ending', 'Narrator', homecoming)
  for (const gig of gigs) {
    add('gig', briefer(gig.contact), gig.brief)
    add('gig-wrap', 'Narrator', gig.wrap)
  }
  for (const [, ...beats] of Object.values(reels))
    for (const beat of beats) add('scene', ...beat.split('|'), 3.3)
  names.forEach((name, d) => {
    for (const line of [intro[d], ready[d], missing[d]]) add('talk', name, line)
    if (d < 4) for (const line of effects[d]) add('talk', name, line)
    for (let act = 0; act < d; act++) add('talk', name, waiting(act))
  })
  for (const line of effects[4]) add('finale', 'Narrator', line)
  for (const line of effects[4]) add('finale', names[4], line)
  for (const line of archive) add('finale', 'Narrator', line)
  add('arrival', 'Narrator', premise)
  for (const line of tapeLines) add('tape', 'Narrator', line)
  for (const r of riders) for (const line of [r.pitch, ...r.reply]) add('courier', r.name, line)
  for (const r of routes)
    for (const said of [r.launch, ...r.inAir, r.reply]) add('mail', ...said.split(' • '))
  for (const line of [...Object.values(announcer).flat(), ...fightTips]) add('ring', 'Announcer', line)
  return [...lines.values()]
}
if (process.argv[1]?.endsWith('voice-script.mjs')) console.log(JSON.stringify(script(), null, 1))
