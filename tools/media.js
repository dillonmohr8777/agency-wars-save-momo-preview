import { readFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'

// The checkout owns the hashes. Hosts without Git LFS can obtain the same public
// art from the immutable art revision, never an unpinned branch or execution URL.
const library =
  'https://media.githubusercontent.com/media/dillonmohr8777/agency-wars-save-momo-preview/829ad0e816e25ac8e5127847665259250b5e5943/'
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
export async function readMedia(name) {
  const raw = await readFile(name)
  if (raw.length > 1024 || !raw.toString().startsWith('version https://git-lfs.github.com/spec/v1')) return raw
  const path = name.replaceAll('\\', '/')
  const oid = raw.toString().match(/^oid sha256:([a-f0-9]{64})$/m)?.[1]
  const size = Number(raw.toString().match(/^size (\d+)$/m)?.[1])
  if (
    !oid ||
    !(size > 0 && size <= (path === 'data/metro.bin' ? 70 : 16) * 1024 * 1024) ||
    (path !== 'data/metro.bin' && !/^assets\/(?:[\w-]+\/)*[\w-]+\.(glb|webp|hdr|woff2)$/.test(path))
  )
    throw new Error('Invalid media pointer for ' + name)
  const local = spawnSync('git', ['lfs', 'smudge', path], {
    input: raw,
    maxBuffer: size + 4096,
    timeout: 45000,
  })
  if (local.status === 0 && local.stdout.length === size && hash(local.stdout) === oid) return local.stdout
  const res = await fetch(library + path, { signal: AbortSignal.timeout(150000), redirect: 'error' })
  if (!res.ok) throw new Error('Fetch the game art with Git LFS. ' + path + ' returned ' + res.status)
  const bytes = Buffer.alloc(size)
  let offset = 0
  for await (const chunk of res.body) {
    if (offset + chunk.length > size) throw new Error('Unexpected length for ' + path)
    bytes.set(chunk, offset)
    offset += chunk.length
  }
  if (offset !== size || hash(bytes) !== oid) throw new Error('Game art failed the SHA-256 check for ' + path)
  return bytes
}
