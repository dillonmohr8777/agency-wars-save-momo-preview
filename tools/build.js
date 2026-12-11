import { build } from 'esbuild'
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
// Build the self-contained game as a static directory. No analytics or runtime CDNs.
await mkdir('dist/vendor', { recursive: true })
for (const name of ['index.html', '.nojekyll', 'src', 'assets', 'vendor/THREE-LICENSE.txt']) {
  await cp(name, 'dist/' + name, { recursive: true })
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
  const { readdir } = await import('node:fs/promises')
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
