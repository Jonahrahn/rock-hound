/**
 * Downloads the USGS Mineral Resources Data System (MRDS, public domain) and
 * builds compact, region-sharded JSON for the map.
 *
 *   npm run import-mrds
 *
 * Output (all generated, git-ignored):
 *   public/data/mrds-index.json   manifest: regions, counts, import date
 *   public/data/mrds/<CODE>.json  { v, rows: [[depId, name, lat, lng, county,
 *                                   commodities, associated, depType, devStat, grade]] }
 *
 * Rows are tuples rather than objects so the browser downloads and parses
 * roughly a fifth of the bytes; src/lib/mrds.ts turns them back into sites.
 */
import {
  createReadStream,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { createInterface } from 'node:readline'
import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const FORMAT_VERSION = 3

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const CACHE = join(ROOT, '.cache')
const ZIP_PATH = join(CACHE, 'mrds-csv.zip')
const CSV_PATH = join(CACHE, 'mrds.csv')
const DATA_DIR = join(ROOT, 'public', 'data')
const OUT_DIR = join(DATA_DIR, 'mrds')
const INDEX_PATH = join(DATA_DIR, 'mrds-index.json')

const MRDS_URL = 'https://mrdata.usgs.gov/mrds/mrds-csv.zip'
/** Per-region cap, applied after sorting by MRDS grade */
const MAX_PER_REGION = 12000
const GOOD_GRADES = new Set(['A', 'B', 'C', 'D'])
const GRADE_RANK = { A: 0, B: 1, C: 2, D: 3 }

/** Commodities a hobby collector might care about (substring match) */
const HOBBY_COMMODITY = [
  'gold', 'silver', 'copper', 'lead', 'zinc', 'gem', 'garnet', 'beryl',
  'aquamarine', 'topaz', 'tourmaline', 'quartz', 'agate', 'jasper', 'opal',
  'turquoise', 'jade', 'nephrite', 'fluorite', 'barite', 'calcite', 'dolomite',
  'diamond', 'corundum', 'ruby', 'sapphire', 'emerald', 'amethyst', 'citrine',
  'obsidian', 'feldspar', 'mica', 'lepidolite', 'zeolite', 'hematite', 'magnetite',
  'pyrite', 'galena', 'sphalerite', 'malachite', 'azurite', 'chrysocolla',
  'selenite', 'gypsum', 'petrified', 'fossil', 'geode', 'nodule', 'chrysoprase',
  'bertrandite', 'spodumene', 'kunzite', 'peridot', 'olivine', 'zircon', 'titanite',
  'epidote', 'prehnite', 'datolite', 'thomsonite', 'staurolite', 'kyanite',
  'rhodonite', 'rhodochrosite', 'smithsonite', 'wulfenite', 'vanadinite',
  'cassiterite', 'tantalum', 'niobium', 'tungsten', 'tin', 'lithium', 'beryllium',
  'uranium', 'thorium', 'rare earth', 'pegmatite', 'mineral', 'silica',
  'crystal', 'marble', 'limestone', 'sandstone', 'granite', 'slate',
  'serpentine', 'chalcedony', 'onyx', 'carnelian', 'sunstone', 'placer', 'alluvial',
  'specimen', 'lapidary', 'ornamental', 'basalt', 'pumice', 'halite', 'salt',
  'sulfur', 'phosphate', 'amber', 'scheelite', 'molybdenite', 'cinnabar', 'stibnite',
  'chromite', 'ilmenite', 'garnierite', 'soapstone', 'talc', 'alabaster', 'travertine',
  'conglomerate', 'breccia', 'schist', 'gneiss', 'rhyolite', 'andesite', 'perlite',
]

const US_STATES = {
  Alabama: 'AL', Alaska: 'AK', Arizona: 'AZ', Arkansas: 'AR', California: 'CA',
  Colorado: 'CO', Connecticut: 'CT', Delaware: 'DE', Florida: 'FL', Georgia: 'GA',
  Hawaii: 'HI', Idaho: 'ID', Illinois: 'IL', Indiana: 'IN', Iowa: 'IA',
  Kansas: 'KS', Kentucky: 'KY', Louisiana: 'LA', Maine: 'ME', Maryland: 'MD',
  Massachusetts: 'MA', Michigan: 'MI', Minnesota: 'MN', Mississippi: 'MS',
  Missouri: 'MO', Montana: 'MT', Nebraska: 'NE', Nevada: 'NV', 'New Hampshire': 'NH',
  'New Jersey': 'NJ', 'New Mexico': 'NM', 'New York': 'NY', 'North Carolina': 'NC',
  'North Dakota': 'ND', Ohio: 'OH', Oklahoma: 'OK', Oregon: 'OR', Pennsylvania: 'PA',
  'Rhode Island': 'RI', 'South Carolina': 'SC', 'South Dakota': 'SD',
  Tennessee: 'TN', Texas: 'TX', Utah: 'UT', Vermont: 'VT', Virginia: 'VA',
  Washington: 'WA', 'West Virginia': 'WV', Wisconsin: 'WI', Wyoming: 'WY',
  'District of Columbia': 'DC', 'Puerto Rico': 'PR', 'U.S. Virgin Islands': 'VI',
}

const CA_PROVINCES = {
  Alberta: 'AB', 'British Columbia': 'BC', Manitoba: 'MB', 'New Brunswick': 'NB',
  Newfoundland: 'NL', 'Newfoundland and Labrador': 'NL', 'Northwest Territories': 'NT',
  'Nova Scotia': 'NS', Nunavut: 'NU', Ontario: 'ON', 'Prince Edward Island': 'PE',
  Quebec: 'QC', Saskatchewan: 'SK', Yukon: 'YT', 'Yukon Territory': 'YT',
}

function parseCsvLine(line) {
  const out = []
  let cur = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"'
        i++
      } else inQuotes = !inQuotes
    } else if (ch === ',' && !inQuotes) {
      out.push(cur)
      cur = ''
    } else cur += ch
  }
  out.push(cur)
  return out
}

/** "Silver, Gold" → ["Silver", "Gold"], de-duplicated case-insensitively */
function splitList(...fields) {
  const seen = new Set()
  const out = []
  for (const field of fields) {
    for (const raw of (field ?? '').split(',')) {
      const item = raw.trim()
      const key = item.toLowerCase()
      if (!item || seen.has(key)) continue
      seen.add(key)
      out.push(item)
    }
  }
  return out
}

function isHobbyCommodity(commods) {
  const text = commods.join(' ').toLowerCase()
  return HOBBY_COMMODITY.some((token) => text.includes(token))
}

/** First listed state/province wins ("Manitoba, Saskatchewan" → MB) */
function regionCode(country, stateField) {
  const name = (stateField ?? '').split(',')[0].replace(/\*/g, '').trim()
  if (country === 'United States') return US_STATES[name] ?? null
  if (country === 'Canada') return CA_PROVINCES[name] ?? null
  if (country === 'Mexico') return 'MX'
  return null
}

function regionLabel(code, county) {
  if (!county) return ''
  if (code === 'LA') return `${county} Parish`
  if (code === 'AK' || code === 'MX' || code === 'PR' || code === 'VI') return county
  if (/^[A-Z]{2}$/.test(code) && Object.values(US_STATES).includes(code)) {
    return `${county} County`
  }
  return county
}

function inNorthAmerica(lat, lng) {
  return lat >= 14 && lat <= 72 && lng >= -172 && lng <= -52
}

async function ensureCsv() {
  mkdirSync(CACHE, { recursive: true })

  if (!existsSync(ZIP_PATH)) {
    console.log('Downloading USGS MRDS (~23 MB)…')
    const res = await fetch(MRDS_URL)
    if (!res.ok) throw new Error(`MRDS download failed: HTTP ${res.status}`)
    writeFileSync(ZIP_PATH, Buffer.from(await res.arrayBuffer()))
  }

  if (!existsSync(CSV_PATH)) {
    console.log('Extracting mrds.csv…')
    execFileSync('unzip', ['-o', '-q', ZIP_PATH, 'mrds.csv', '-d', CACHE], {
      stdio: 'inherit',
    })
  }
}

async function main() {
  await ensureCsv()

  mkdirSync(OUT_DIR, { recursive: true })
  for (const f of readdirSync(OUT_DIR).filter((n) => n.endsWith('.json'))) {
    rmSync(join(OUT_DIR, f))
  }
  // Files written by earlier versions of this script
  for (const stale of ['sites-mrds.json', 'sites-mrds-meta.json']) {
    rmSync(join(DATA_DIR, stale), { force: true })
  }

  const rl = createInterface({ input: createReadStream(CSV_PATH), crlfDelay: Infinity })

  let headers = null
  const byRegion = new Map()
  const seen = new Set()
  const skipped = { grade: 0, country: 0, coords: 0, name: 0, commodity: 0, region: 0, dupe: 0 }
  let total = 0

  for await (const line of rl) {
    if (!headers) {
      headers = parseCsvLine(line)
      continue
    }
    total++
    const row = parseCsvLine(line)
    const rec = Object.fromEntries(headers.map((h, i) => [h, row[i] ?? '']))

    const grade = (rec.score || 'E').trim().toUpperCase()
    if (!GOOD_GRADES.has(grade)) {
      skipped.grade++
      continue
    }

    const country = rec.country?.trim()
    const code = regionCode(country, rec.state)
    if (!['United States', 'Canada', 'Mexico'].includes(country)) {
      skipped.country++
      continue
    }
    if (!code) {
      skipped.region++
      continue
    }

    const lat = Number.parseFloat(rec.latitude)
    const lng = Number.parseFloat(rec.longitude)
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !inNorthAmerica(lat, lng)) {
      skipped.coords++
      continue
    }

    const name = rec.site_name?.trim()
    if (!name) {
      skipped.name++
      continue
    }

    const commods = splitList(rec.commod1, rec.commod2, rec.commod3)
    if (commods.length === 0 || !isHobbyCommodity(commods)) {
      skipped.commodity++
      continue
    }

    const key = `${lat.toFixed(3)}_${lng.toFixed(3)}_${name.toLowerCase()}`
    if (seen.has(key)) {
      skipped.dupe++
      continue
    }
    seen.add(key)

    // Ore + gangue minerals: often more interesting to collectors than the
    // commodity (e.g. a copper prospect with garnet and epidote gangue).
    const commodKeys = new Set(commods.map((c) => c.toLowerCase()))
    const associated = splitList(rec.ore, rec.gangue).filter(
      (m) => !commodKeys.has(m.toLowerCase()),
    )

    const depId = Number.parseInt(rec.dep_id, 10)
    const tuple = [
      Number.isFinite(depId) ? depId : rec.dep_id,
      name,
      Math.round(lat * 1e4) / 1e4,
      Math.round(lng * 1e4) / 1e4,
      regionLabel(code, rec.county?.trim()),
      commods.join('|'),
      associated.join('|'),
      rec.dep_type?.trim() ?? '',
      rec.dev_stat?.trim() ?? '',
      grade,
    ]

    if (!byRegion.has(code)) byRegion.set(code, [])
    byRegion.get(code).push(tuple)
  }

  const index = {
    v: FORMAT_VERSION,
    source: 'USGS Mineral Resources Data System (MRDS)',
    sourceUrl: 'https://mrdata.usgs.gov/mrds/',
    importedAt: new Date().toISOString(),
    totalSites: 0,
    regions: [],
  }

  let bytes = 0
  for (const [code, rows] of byRegion) {
    rows.sort((a, b) => GRADE_RANK[a[9]] - GRADE_RANK[b[9]] || a[1].localeCompare(b[1]))
    const capped = rows.slice(0, MAX_PER_REGION)
    const json = JSON.stringify({ v: FORMAT_VERSION, rows: capped })
    bytes += json.length
    writeFileSync(join(OUT_DIR, `${code}.json`), json)
    // [south, west, north, east] so the app can fly to a region when it's picked
    const bbox = capped.reduce(
      (b, r) => [Math.min(b[0], r[2]), Math.min(b[1], r[3]), Math.max(b[2], r[2]), Math.max(b[3], r[3])],
      [90, 180, -90, -180],
    )
    index.regions.push({ code, count: capped.length, file: `mrds/${code}.json`, bbox })
    index.totalSites += capped.length
  }

  index.regions.sort((a, b) => a.code.localeCompare(b.code))
  writeFileSync(INDEX_PATH, JSON.stringify(index, null, 2))

  console.log(
    `MRDS import: ${index.totalSites.toLocaleString()} sites in ${index.regions.length} regions ` +
      `(${(bytes / 1e6).toFixed(1)} MB)`,
  )
  console.log(`  Read ${total.toLocaleString()} rows; skipped`, skipped)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
