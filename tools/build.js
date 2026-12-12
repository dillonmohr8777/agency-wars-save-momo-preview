import { compactGLB } from './compact.mjs'
import { readMedia } from './media.js'
import { build } from 'esbuild'
import { cp, mkdir, readFile, writeFile, readdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { dirname } from 'node:path'
// Build the self-contained game as a static directory. No analytics or runtime CDNs.
await mkdir('dist/vendor', { recursive: true })
await cp('node_modules/meshoptimizer/LICENSE.md', 'dist/vendor/MESHOPT-LICENSE.txt')
for (const name of ['index.html', 'momo.html', '.nojekyll', 'src', 'assets', 'vendor/THREE-LICENSE.txt']) {
  await cp(name, 'dist/' + name, { recursive: true })
}
for (const name of await readdir('assets', { recursive: true })) {
  if (/\.(webp|glb|hdr|woff2)$/.test(name)) {
    const bytes = await readMedia('assets/' + name)
    if (bytes.length < 1024) throw new Error('Incomplete media ' + name)
    await writeFile('dist/assets/' + name, bytes)
    // Existing tabs may still run the previous GLTF loader. Only the new
    // executable requests compressed models, at an independent URL.
    if (name.endsWith('.glb')) {
      const packed = 'dist/stream/' + name
      await mkdir(dirname(packed), { recursive: true })
      await writeFile(packed, await compactGLB(bytes))
    }
  }
}
const raw = await readMedia('data/metro.bin')
const table = JSON.parse(await readFile('data/parts.json', 'utf8'))
await mkdir('dist/assets/region', { recursive: true })
let start = 0
for (const [id, [size, plain, expected]] of Object.entries(table)) {
  if (!/^[cr]-?\d+_-?\d+$/.test(id) || size <= 0 || plain < 4) throw Error('Bad regional index')
  const piece = raw.subarray(start, start + size)
  if (createHash('sha256').update(piece).digest('hex') !== expected) throw Error('Bad geographic data ' + id)
  await writeFile('dist/assets/region/' + id + '.bin', piece)
  start += size
}
if (start !== raw.length) throw Error('Unexpected data in geographic package')
await cp('data/README.md', 'dist/assets/region/SOURCES.md')
await build({
  entryPoints: ['tools/three.js'],
  bundle: true,
  format: 'esm',
  minify: true,
  target: 'es2022',
  outfile: 'dist/vendor/three.js',
})
// Bundle each page into a single graph. A cached tab must never combine
// an earlier controller, shader or save reader with part of a newer game.
await build({
  entryPoints: ['dist/src/main.js', 'dist/src/garage.js'],
  bundle: true,
  format: 'esm',
  minify: true,
  target: 'es2022',
  // Preserve shader byte strings as escaped literals in the generated scripts.
  supported: { 'template-literal': false },
  define: { AW_MODEL_BASE: JSON.stringify('./stream/') },
  outdir: 'dist/runtime',
})
const revision = async (name) =>
  createHash('sha256')
    .update(await readFile('dist/' + name))
    .digest('hex')
    .slice(0, 12)
for (const [page, entry] of [
  ['index.html', 'main'],
  ['momo.html', 'garage'],
]) {
  const code = 'runtime/' + entry + '.js'
  let html = (await readFile(page, 'utf8')).replace(
    'src/' + entry + '.js',
    code + '?v=' + (await revision(code)),
  )
  for (const [, style] of html.matchAll(/(src\/[a-z-]+\.css)"/g)) {
    html = html.replace(style + '"', style + '?v=' + (await revision(style)) + '"')
  }
  await writeFile('dist/' + page, html)
}
const manifest = {}
async function hash(path) {
  for (const entry of await readdir('dist/' + path, { withFileTypes: true })) {
    const name = path + entry.name
    if (entry.isDirectory()) await hash(name + '/')
    else if (name !== 'manifest.json')
      manifest[name] = createHash('sha256')
        .update(await readFile('dist/' + name))
        .digest('hex')
  }
}
await hash('')
await writeFile('dist/manifest.json', JSON.stringify(manifest, null, 2) + '\n')
console.log(Object.keys(manifest).length + ' game files ready in dist')
