import { readFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'

// A fresh clone can contain LFS pointers when the host has no global Git filters.
// Resolve those bytes into the build, leaving the checkout and its hooks alone.
export async function readMedia(name) {
  const raw = await readFile(name)
  if (raw.length > 1024 || !raw.toString('utf8').startsWith('version https://git-lfs.github.com/spec/v1'))
    return raw
  const oid = raw.toString().match(/^oid sha256:([a-f0-9]{64})$/m)?.[1]
  if (!oid) throw new Error('Invalid LFS pointer for ' + name)
  const bytes = execFileSync('git', ['lfs', 'smudge', name], { input: raw, maxBuffer: 16 * 1024 * 1024 })
  if (createHash('sha256').update(bytes).digest('hex') !== oid)
    throw new Error('Missing game asset ' + name + '. Fetch the art with Git LFS and retry.')
  return bytes
}
