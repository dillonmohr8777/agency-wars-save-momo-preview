import { readMedia } from './media.js'
import { build } from 'esbuild'
import { cp, mkdir, readFile, writeFile, readdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
// Build the self-contained game as a static directory. No analytics or runtime CDNs.
await mkdir('dist/vendor', { recursive: true })
for (const name of ['index.html', '.nojekyll', 'src', 'assets', 'vendor/THREE-LICENSE.txt']) {
  await cp(name, 'dist/' + name, { recursive: true })
}
for (const name of await readdir('assets', { recursive: true })) {
  if (/\.(webp|glb|woff2)$/.test(name)) {
    const bytes = await readMedia('assets/' + name)
    if (bytes.length < 1024) throw new Error('Incomplete media ' + name)
    await writeFile('dist/assets/' + name, bytes)
  }
}
await build({
  entryPoints: ['tools/three.js'],
  bundle: true,
  format: 'esm',
  minify: true,
  target: 'es2022',
  outfile: 'dist/vendor/three.js',
})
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
