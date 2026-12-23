import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync, readdirSync } from 'node:fs'
import { script } from '../tools/voice-script.mjs'
import { lineId, roleOf } from '../src/voice.js'
import { cues, cueFor, menuCue, endings } from '../src/score.js'
import { lineFor } from '../src/frequency-ui.js'
import { startFrequency, names } from '../src/frequency.js'
import { start, fresh } from '../src/game.js'

const lines = script()
const report = JSON.parse(readFileSync('data/voice-report.json', 'utf8'))
const heard = new Map(report.lines.map((l) => [l.id, l]))

test('Every spoken line in the game has its own recording', () => {
  assert.ok(lines.length >= 298, 'The script lost lines: ' + lines.length)
  for (const line of lines) {
    const file = 'assets/voice/' + line.id + '.m4a'
    assert.ok(existsSync(file), line.role + ' has no take for: ' + line.text)
    assert.ok(statSync(file).size > 900, 'Empty take: ' + line.text)
  }
  const wanted = new Set(lines.map((l) => l.id + '.m4a'))
  const extra = readdirSync('assets/voice').filter((f) => f.endsWith('.m4a') && !wanted.has(f))
  assert.deepEqual(extra, [], 'Recordings for lines that no longer exist')
})
test('A separate listener heard the words on the page', () => {
  for (const line of lines) {
    const take = heard.get(line.id)
    assert.ok(take, 'No listening report for: ' + line.text)
    assert.equal(take.text, line.text)
    // Two-word shouts can only be right, half right or wrong. "Round won" and "Round one" sound the same.
    const slack = line.text.split(' ').length <= 2 ? 0.5 : 0.34
    if (take.wer !== null)
      assert.ok(take.wer <= slack, take.wer + ' word error: ' + line.text + ' / ' + take.heard)
    if (line.limit) assert.ok(take.seconds <= 3.4 + 2.5, 'Longer than a scene will wait: ' + line.text)
  }
  const spoken = lines.map((l) => heard.get(l.id).wer).filter((n) => n !== null)
  assert.ok(spoken.reduce((a, b) => a + b, 0) / spoken.length < 0.03)
})
test('The street conversations always choose a line that was recorded', () => {
  const ids = new Set(lines.map((l) => l.id))
  const s = startFrequency(start(fresh(), null, true))
  const f = s.save.frequency
  for (let act = 0; act <= 5; act++)
    for (let d = 0; d < 5; d++)
      for (const power of [false, true])
        for (const met of [false, true])
          for (const choice of [0, 1, 2]) {
            f.act = act
            f.power[d] = power
            f.met[d] = met
            f.choices = f.choices.map((_, i) => (i < act ? choice : -1))
            const text = lineFor(s, d)
            assert.ok(ids.has(lineId(names[d], text)), names[d] + ': ' + text)
          }
  assert.equal(roleOf('Iris Bell'), roleOf('Iris'))
})
test('Every mode has a recorded cue and every cue is on disk', () => {
  for (const cue of cues) assert.ok(statSync('assets/score/' + cue + '.m4a').size > 200000, cue)
  const known = new Set(cues)
  const base = { save: {}, k: 'O' }
  const scenes = [
    base,
    { ...base, ridge: true },
    { ...base, metro: true, flying: true },
    { ...base, metro: true, car: true },
    { ...base, underground: {} },
    { ...base, roamMode: 'fight' },
    ...[0, 1, 2].map((venue) => ({ ...base, arena: { venue } })),
    ...'CBKHYFGDETRLMUP'.split('').map((k) => ({ ...base, k })),
    ...['commons', 'underground', 'syndicate'].map((ending) => ({
      ...base,
      frequency: true,
      save: { frequency: { ending } },
    })),
  ]
  for (const s of scenes)
    for (const station of [0, 1, 2])
      for (let turn = 0; turn < 6; turn++) assert.ok(known.has(cueFor(s, station, turn)), JSON.stringify(s))
  assert.equal(cueFor({ ...base, k: 'J' }), null, 'The rhythm puzzle keeps its own notes')
  for (const cue of endings) assert.ok(known.has(cue))
  for (const mode of ['title', 'film', 'ending', 'brief']) assert.ok(known.has(menuCue(mode, 1)))
})
