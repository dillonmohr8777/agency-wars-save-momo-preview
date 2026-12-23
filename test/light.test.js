import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { baked } from '../src/light-frame.js'
import { S, EDGE } from '../src/city.js'

test('The light maps cover every block a player can reach or see up close', () => {
  assert.ok(baked.origin <= -2 * S)
  assert.ok(baked.origin + baked.extent >= EDGE + 2 * S)
  const report = JSON.parse(readFileSync('data/light-report.json', 'utf8'))
  assert.equal(report.blocks, 400)
  assert.deepEqual(baked, { origin: report.origin, extent: report.extent, scale: report.scale })
  for (const name of ['sky', 'bounce', 'night'])
    for (const size of ['', '-s']) assert.ok(statSync('assets/light/' + name + size + '.webp').size > 50000)
})
test('Sharp sheets exist for every storefront and ground texture, at twice the original size or more', () => {
  const size = (f) => {
    const b = readFileSync(f)
    const kind = b.toString('latin1', 12, 16)
    if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]
    if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]
    const n = b.readUInt32LE(21)
    return [1 + (n & 0x3fff), 1 + ((n >> 14) & 0x3fff)]
  }
  for (const name of ['frontages', 'rowhomes', 'road', 'sidewalk', 'lawn', 'masonry', 'grain', 'road-arm']) {
    const [w, h] = size('assets/' + name + '.webp'),
      [W, H] = size('assets/' + name + '-hd.webp')
    assert.ok(W >= 2 * w && H >= 2 * h, name + ' ' + [w, h, W, H])
  }
})
