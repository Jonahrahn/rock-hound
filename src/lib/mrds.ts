import type { HoundingSite } from '../types'

/** Must match FORMAT_VERSION in scripts/import-mrds.mjs */
export const MRDS_FORMAT_VERSION = 3

export interface MrdsRegion {
  code: string
  count: number
  /** Path relative to the data directory, e.g. `mrds/AZ.json` */
  file: string
  /** [south, west, north, east] */
  bbox: [number, number, number, number]
}

export interface MrdsManifest {
  v: number
  source: string
  sourceUrl: string
  importedAt: string
  totalSites: number
  regions: MrdsRegion[]
}

/** [depId, name, lat, lng, region, commodities, associated, depType, devStat, grade] */
export type MrdsRow = [
  number | string,
  string,
  number,
  number,
  string,
  string,
  string,
  string,
  string,
  string,
]

interface MrdsShard {
  v: number
  rows: MrdsRow[]
}

/** Works from the site root locally and from a sub-path on GitHub Pages */
export function dataUrl(path: string): string {
  return `${import.meta.env.BASE_URL}data/${path}`
}

// Shared across every reference site so 100k+ records don't each carry copies
const REFERENCE_TOOLS = ['Rock hammer', 'Hand lens', 'GPS', 'Land-status research']
const REFERENCE_SEASON = 'Varies — check land status'
const REFERENCE_REGULATIONS =
  'USGS reference record only — not a collecting permit. Many of these are old mines, ' +
  'active claims, or private land. Verify land ownership, claims, and closures before ' +
  'you go, and never enter mine workings.'
const EMPTY: string[] = []

function splitPipes(s: string): string[] {
  return s ? s.split('|') : EMPTY
}

const BARE_NAME = /^(unknown|unnamed|no name|none)?$/i

/** "Unknown" × 3,000 is useless in a list: describe the record instead */
function displayName(name: string, minerals: string[], devStat: string): string {
  const trimmed = name.trim()
  if (!BARE_NAME.test(trimmed)) return trimmed
  const kind = /prospect/i.test(devStat)
    ? 'Prospect'
    : /producer|plant/i.test(devStat)
      ? 'Mine'
      : /occurrence/i.test(devStat)
        ? 'Occurrence'
        : 'Site'
  return ['Unnamed', minerals[0], kind].filter(Boolean).join(' ')
}

export function hydrateRow(row: MrdsRow, code: string): HoundingSite {
  const [depId, name, lat, lng, region, commods, associated, depType, devStat, grade] = row
  const minerals = splitPipes(commods)
  return {
    id: `mrds-${depId}`,
    name: displayName(name, minerals, devStat),
    lat,
    lng,
    state: code,
    region,
    minerals,
    associated: splitPipes(associated),
    depositType: depType || undefined,
    devStatus: devStat || undefined,
    mrdsGrade: grade,
    access: 'unknown',
    bestSeason: REFERENCE_SEASON,
    tools: REFERENCE_TOOLS,
    regulations: REFERENCE_REGULATIONS,
    tier: 'reference',
  }
}

export async function fetchManifest(signal?: AbortSignal): Promise<MrdsManifest> {
  const res = await fetch(dataUrl('mrds-index.json'), { signal })
  if (!res.ok) throw new Error('USGS data not found. Run `npm run import-mrds`.')
  const manifest = (await res.json()) as MrdsManifest
  if (manifest.v !== MRDS_FORMAT_VERSION || !Array.isArray(manifest.regions)) {
    throw new Error('USGS data is from an older version. Run `npm run import-mrds`.')
  }
  return manifest
}

/**
 * `version` (the import date) makes each import's files a new URL, so the
 * service worker can keep them indefinitely and still pick up a new import.
 */
export async function fetchRegion(
  region: MrdsRegion,
  version: string,
  signal?: AbortSignal,
): Promise<HoundingSite[]> {
  const res = await fetch(`${dataUrl(region.file)}?v=${encodeURIComponent(version)}`, { signal })
  if (!res.ok) throw new Error(`Couldn't load USGS data for ${region.code}.`)
  const shard = (await res.json()) as MrdsShard
  return shard.rows.map((row) => hydrateRow(row, region.code))
}

/** USGS record page for a reference site (derived from its id to save memory) */
export function mrdsRecordUrl(site: HoundingSite): string | null {
  if (site.tier !== 'reference' || !site.id.startsWith('mrds-')) return null
  return `https://mrdata.usgs.gov/mrds/show-mrds.php?dep_id=${encodeURIComponent(site.id.slice(5))}`
}

/** One-line summary for reference sites, which have no written description */
export function describeReferenceSite(site: HoundingSite): string {
  const parts: string[] = []
  if (site.devStatus && site.devStatus !== 'Unknown') parts.push(site.devStatus)
  if (site.depositType) parts.push(`${site.depositType.toLowerCase()} deposit`)
  const lead = parts.length > 0 ? `${parts.join(' · ')}. ` : ''
  return `${lead}Recorded by the USGS for ${site.minerals.join(', ').toLowerCase()}.`
}
