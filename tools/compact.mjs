import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'
import { gzipSync } from 'node:zlib'

const sha = (bytes) => createHash('sha256').update(bytes).digest('hex')
const JSON_CHUNK = 0x4e4f534a,
  BIN_CHUNK = 0x004e4942
const aligned = (n) => (n + 3) & ~3
const meshopt = ['EXT_meshopt_compression', 'KHR_meshopt_compression']
const fieldWidth = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }
const elements = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }
export function unpack(bytes) {
  assert.ok(Buffer.isBuffer(bytes) && bytes.length > 28 && bytes.length <= 32 * 1024 * 1024)
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF')
  assert.equal(bytes.readUInt32LE(4), 2)
  assert.equal(bytes.readUInt32LE(8), bytes.length)
  assert.equal(bytes.readUInt32LE(16), JSON_CHUNK)
  const offset = 20 + bytes.readUInt32LE(12)
  assert.equal(bytes.readUInt32LE(offset + 4), BIN_CHUNK)
  assert.equal(offset + 8 + bytes.readUInt32LE(offset), bytes.length)
  const json = JSON.parse(bytes.toString('utf8', 20, offset))
  assert.equal(json.asset.version, '2.0')
  const bin = bytes.subarray(offset + 8)
  assert.equal(aligned(json.buffers[0].byteLength), bin.length)
  return { json, bin }
}
function output(json, bin) {
  const body = Buffer.from(JSON.stringify(json))
  const offset = 20 + aligned(body.length)
  const result = Buffer.alloc(offset + 8 + bin.length)
  result.write('glTF')
  result.writeUInt32LE(2, 4)
  result.writeUInt32LE(result.length, 8)
  result.writeUInt32LE(offset - 20, 12)
  result.writeUInt32LE(JSON_CHUNK, 16)
  body.copy(result, 20)
  result.fill(32, 20 + body.length, offset)
  result.writeUInt32LE(bin.length, offset)
  result.writeUInt32LE(BIN_CHUNK, offset + 4)
  bin.copy(result, offset + 8)
  return result
}
function slice(bin, view) {
  const offset = view.byteOffset ?? 0
  assert(Number.isSafeInteger(offset) && offset >= 0 && offset % 4 === 0)
  assert(
    Number.isSafeInteger(view.byteLength) && view.byteLength > 0 && offset + view.byteLength <= bin.length,
  )
  return bin.subarray(offset, offset + view.byteLength)
}
export async function verifyGLB(input, encoded, decoder = MeshoptDecoder) {
  const { json: source, bin } = unpack(input)
  const { json: dest, bin: packed } = unpack(encoded)
  const mode = meshopt.find((x) => dest.extensionsRequired?.includes(x))
  assert(mode && dest.extensionsUsed?.includes(mode))
  assert.equal(dest.buffers.length, 2)
  assert.equal(dest.buffers[1].byteLength, source.buffers[0].byteLength)
  assert.equal(dest.buffers[1].extensions[mode].fallback, true)
  const withoutPackaging = ({
    buffers,
    bufferViews,
    extensionsRequired = [],
    extensionsUsed = [],
    ...rest
  }) => ({
    ...rest,
    extensionsRequired: extensionsRequired.filter((x) => x !== mode),
    extensionsUsed: extensionsUsed.filter((x) => x !== mode),
  })
  assert.deepEqual(withoutPackaging(source), withoutPackaging(dest))
  assert.equal(source.bufferViews.length, dest.bufferViews.length)
  await decoder.ready
  for (const [i, original] of source.bufferViews.entries()) {
    const view = dest.bufferViews[i],
      ext = view.extensions?.[mode]
    const { buffer, byteOffset, extensions, ...meta } = view
    const { buffer: _, byteOffset: __, ...other } = original
    assert.deepEqual(meta, other)
    const before = slice(bin, original)
    if (ext) {
      assert.equal(buffer, 1)
      assert.equal(ext.buffer, 0)
      assert.equal(ext.count * ext.byteStride, view.byteLength)
      const check = Buffer.alloc(view.byteLength)
      decoder.decodeGltfBuffer(check, ext.count, ext.byteStride, slice(packed, ext), ext.mode, 'NONE')
      assert(before.equals(check), 'Decoded view mismatch ' + i)
    } else {
      assert.equal(buffer, 0)
      assert(before.equals(slice(packed, view)), 'Uncompressed view mismatch ' + i)
    }
  }
}
export async function compactGLB(input, version = 1) {
  await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready])
  const { json, bin } = unpack(input)
  assert.equal(json.buffers.length, 1)
  assert(!json.buffers[0].uri)
  assert(json.images?.every((image) => image.bufferView != null && !image.uri) ?? true)
  assert(!json.extensionsUsed?.some((x) => meshopt.includes(x)))
  const mode = meshopt[version]
  assert(mode)
  const indexViews = new Set(
    json.meshes.flatMap((m) =>
      m.primitives.flatMap((p) => (p.indices == null ? [] : [json.accessors[p.indices].bufferView])),
    ),
  )
  const info = new Map()
  for (const a of json.accessors) {
    if (a.bufferView == null) continue
    const stride = fieldWidth[a.componentType] * elements[a.type]
    assert(Number.isInteger(stride))
    const view = json.bufferViews[a.bufferView]
    if (info.has(a.bufferView) && !view.byteStride) info.set(a.bufferView, 0)
    else info.set(a.bufferView, view.byteStride ?? stride)
  }
  const chunks = [],
    positions = new Map()
  let offset = 0,
    count = 0
  for (const [id, view] of json.bufferViews.entries()) {
    assert.equal(view.buffer, 0)
    assert(!view.extensions)
    const raw = slice(bin, view),
      stride = info.get(id)
    let body = raw,
      part = view
    const geometry = indexViews.has(id)
    const supported = geometry ? [2, 4].includes(stride) : stride % 4 === 0 && stride <= 256
    if (raw.length >= 256 && stride && supported && raw.length % stride === 0) {
      const n = raw.length / stride
      const kind = geometry ? 'INDICES' : 'ATTRIBUTES'
      // INDICES preserves the exact sequence. TRIANGLES can rotate the
      // corners in a face, and the resulting bytes would differ.
      const packed = Buffer.from(MeshoptEncoder.encodeGltfBuffer(raw, n, stride, kind, version))
      if (
        packed.length + 72 < raw.length &&
        gzipSync(packed, { level: 4 }).length + 30 < gzipSync(raw, { level: 4 }).length
      ) {
        part = { buffer: 0, byteLength: packed.length, byteStride: stride, count: n, mode: kind }
        view.extensions = { [mode]: part }
        view.buffer = 1
        body = packed
        count++
      }
    }
    const key = sha(body)
    if (!positions.has(key)) {
      positions.set(key, offset)
      chunks.push(body, Buffer.alloc(aligned(body.length) - body.length))
      offset += aligned(body.length)
    }
    part.byteOffset = positions.get(key)
  }
  if (!count) return input
  json.extensionsRequired = [...(json.extensionsRequired ?? []), mode]
  json.extensionsUsed = [...(json.extensionsUsed ?? []), mode]
  json.buffers = [
    { byteLength: offset },
    { byteLength: json.buffers[0].byteLength, extensions: { [mode]: { fallback: true } } },
  ]
  const result = output(json, Buffer.concat(chunks))
  await verifyGLB(input, result)
  if (result.length >= input.length || gzipSync(result).length >= gzipSync(input).length) return input
  return result
}
