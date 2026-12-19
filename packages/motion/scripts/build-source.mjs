/* Emits preserved-JSX source + .d.ts to dist/source/ for the "solid" export condition,
 * then rewrites `@/` aliases and extensionless relative imports to explicit ESM specifiers. */
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, posix, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const pkgDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(pkgDir, 'dist/source')
const require = createRequire(import.meta.url)
const tscPath = require.resolve('typescript/bin/tsc', { paths: [pkgDir, resolve(pkgDir, '../..')] })

const result = spawnSync(process.execPath, [tscPath, '-p', 'tsconfig.build.json'], {
  cwd: pkgDir,
  stdio: 'inherit',
})
if (result.status !== 0)
  process.exit(result.status ?? 1)

function walk(dir, files = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) walk(full, files)
    else files.push(full)
  }
  return files
}

function toPosixRelative(fromDir, targetPath) {
  let rel = relative(fromDir, targetPath).split('\\').join('/')
  if (!rel.startsWith('.')) rel = `./${rel}`
  return rel
}

function resolveRuntimeTarget(fromFile, specifier) {
  const fromDir = dirname(fromFile)
  let base
  if (specifier.startsWith('@/')) {
    base = join(outDir, specifier.slice(2))
  }
  else if (specifier.startsWith('.')) {
    base = resolve(fromDir, specifier)
  }
  else {
    return specifier
  }

  // Already has an explicit runtime extension and exists
  if (/\.(?:mjs|cjs|js|jsx|json)$/.test(base) && existsSync(base)) {
    return toPosixRelative(fromDir, base)
  }

  for (const ext of ['.js', '.jsx']) {
    if (existsSync(`${base}${ext}`))
      return toPosixRelative(fromDir, `${base}${ext}`)
  }

  if (existsSync(base) && statSync(base).isDirectory()) {
    for (const indexFile of ['index.js', 'index.jsx']) {
      const candidate = join(base, indexFile)
      if (existsSync(candidate))
        return toPosixRelative(fromDir, candidate)
    }
  }

  // Type-only re-exports can survive as empty imports if untouched; fall back to posix relative.
  return toPosixRelative(fromDir, base)
}

function resolveDeclarationTarget(fromFile, specifier) {
  const fromDir = dirname(fromFile)
  if (!specifier.startsWith('@/'))
    return specifier
  const target = join(outDir, specifier.slice(2))
  return toPosixRelative(fromDir, target)
}

const SPECIFIER_RE = /(\b(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?|\bimport\s*\(\s*)(['"])([^'"]+)\2/g

for (const file of walk(outDir)) {
  const isDts = file.endsWith('.d.ts')
  const isRuntime = file.endsWith('.js') || file.endsWith('.jsx')
  if (!isDts && !isRuntime) continue

  const content = readFileSync(file, 'utf8')
  const rewritten = content.replace(SPECIFIER_RE, (match, prefix, quote, specifier) => {
    if (!specifier.startsWith('@/') && !specifier.startsWith('.'))
      return match
    const next = isDts
      ? resolveDeclarationTarget(file, specifier)
      : resolveRuntimeTarget(file, specifier)
    return `${prefix}${quote}${next}${quote}`
  })

  if (rewritten !== content)
    writeFileSync(file, rewritten, 'utf8')
}
