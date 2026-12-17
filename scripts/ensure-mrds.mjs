/**
 * Runs before `dev` and `build`: generates the USGS data if it is missing,
 * incomplete, or from an older format. Set SKIP_MRDS=1 to build without it
 * (the app still works with only the curated sites).
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const FORMAT_VERSION = 3
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const DATA_DIR = join(ROOT, 'public', 'data')
const INDEX_PATH = join(DATA_DIR, 'mrds-index.json')

function problem() {
  if (!existsSync(INDEX_PATH)) return 'not found'
  try {
    const index = JSON.parse(readFileSync(INDEX_PATH, 'utf8'))
    if (index.v !== FORMAT_VERSION) return 'from an older format'
    const missing = index.regions.find((r) => !existsSync(join(DATA_DIR, r.file)))
    if (missing) return `incomplete (${missing.file} missing)`
  } catch {
    return 'unreadable'
  }
  return null
}

if (process.env.SKIP_MRDS) {
  console.log('SKIP_MRDS set — skipping USGS data check.')
} else {
  const issue = problem()
  if (issue) {
    console.log(`USGS data ${issue} — running import-mrds (one-time, ~30 s)…`)
    execFileSync(process.execPath, [join(ROOT, 'scripts', 'import-mrds.mjs')], {
      stdio: 'inherit',
      cwd: ROOT,
    })
  }
}
