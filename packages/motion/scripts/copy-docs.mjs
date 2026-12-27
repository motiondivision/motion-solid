import { copyFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const pkgDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const repoRoot = resolve(pkgDir, '../..')

for (const file of ['README.md', 'NOTICE', 'LICENSE', 'CHANGELOG.md']) {
  copyFileSync(join(repoRoot, file), join(pkgDir, file))
}
