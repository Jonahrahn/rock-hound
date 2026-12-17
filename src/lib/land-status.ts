/**
 * "Can I dig here?" — who manages the land under a point, from the BLM's
 * Surface Management Agency (SMA) data, plus a count of active mining claims.
 * Both services are public, allow cross-origin requests, and cover the US only.
 */

const SMA = 'https://gis.blm.gov/arcgis/rest/services/lands'
const CLAIMS =
  'https://nlsdbpubgis.blm.gov/arcgis/rest/services/Mining_Claims/MiningClaims/MapServer/1/query'

/** Colored land ownership tiles (private and unknown land is left clear) */
export const LAND_TILES = {
  url: `${SMA}/BLM_Natl_SMA_Cached_without_PriUnk/MapServer/tile/{z}/{y}/{x}`,
  attribution: 'Land status: <a href="https://www.blm.gov/">BLM</a>',
  /** The cache stops at level 14; Leaflet scales it up past that */
  maxNativeZoom: 14,
}

/** BLM's map of mining claims, for checking a claim in detail */
export const CLAIMS_MAP_URL = 'https://mlrs.blm.gov/s/research-map'
export const ROCKHOUNDING_RULES_URL = 'https://www.blm.gov/basic/rockhounding'

export type LandKind =
  | 'blm'
  | 'usfs'
  | 'nps'
  | 'fws'
  | 'military'
  | 'tribal'
  | 'reclamation'
  | 'state'
  | 'local'
  | 'otherFederal'
  | 'private'

/** ok: hobby collecting is usually allowed · check: depends on the rules · no: collecting is not allowed */
export type LandVerdict = 'ok' | 'check' | 'no'

export interface LandKindInfo {
  label: string
  /** Swatch color, matching BLM's own map */
  color: string
  verdict: LandVerdict
  advice: string
}

export const LAND_KINDS: Record<LandKind, LandKindInfo> = {
  blm: {
    label: 'Bureau of Land Management',
    color: '#fee679',
    verdict: 'ok',
    advice:
      'Collecting reasonable amounts for personal use is generally allowed without a permit. Stay off mining claims, and check for closures and wilderness rules.',
  },
  usfs: {
    label: 'National Forest',
    color: '#ccebc5',
    verdict: 'ok',
    advice:
      'Collecting small amounts for personal use is generally allowed. Some forests and ranger districts set their own limits, so check with the district.',
  },
  nps: {
    label: 'National Park Service',
    color: '#cabddc',
    verdict: 'no',
    advice: 'Collecting rocks, minerals and fossils is prohibited.',
  },
  fws: {
    label: 'National Wildlife Refuge',
    color: '#7fcca7',
    verdict: 'no',
    advice: 'Collecting is generally prohibited on wildlife refuges.',
  },
  military: {
    label: 'Military land',
    color: '#fbb4ce',
    verdict: 'no',
    advice: 'Off limits without authorization.',
  },
  tribal: {
    label: 'Tribal land',
    color: '#fdb46c',
    verdict: 'no',
    advice: 'Collect only with the permission of the tribe or Native corporation.',
  },
  reclamation: {
    label: 'Bureau of Reclamation',
    color: '#ffffb3',
    verdict: 'check',
    advice: 'Rules vary by project area. Check with the local office.',
  },
  state: {
    label: 'State land',
    color: '#b3e3ee',
    verdict: 'check',
    advice:
      'Rules vary by state. State trust land often needs a permit, and most state parks ban collecting.',
  },
  local: {
    label: 'City or county land',
    color: '#8fb5be',
    verdict: 'check',
    advice: 'Check local rules before collecting.',
  },
  otherFederal: {
    label: 'Other federal land',
    color: '#e4c49f',
    verdict: 'check',
    advice: 'Check with the managing agency before collecting.',
  },
  private: {
    label: 'Private or unmapped land',
    color: 'transparent',
    verdict: 'check',
    advice: 'Assume it’s private. Collect only with the landowner’s permission.',
  },
}

/** Legend order for the map overlay */
export const LEGEND_KINDS: LandKind[] = ['blm', 'usfs', 'state', 'nps', 'fws', 'tribal', 'military', 'otherFederal']

const VERDICT_LABEL: Record<LandVerdict, string> = {
  ok: 'Collecting usually allowed',
  check: 'Check the rules',
  no: 'No collecting',
}

export function verdictLabel(verdict: LandVerdict): string {
  return VERDICT_LABEL[verdict]
}

export interface LandResult {
  kind: LandKind
  /** e.g. "Nantahala National Forest", when the data names a single unit */
  unit?: string
}

const NO_NAME = new Set(['', 'null', 'none', 'undetermined', 'unknown'])

export function landKindFor(dept: string | undefined, agency: string | undefined): LandKind {
  switch (agency) {
    case 'BLM':
      return 'blm'
    case 'USFS':
      return 'usfs'
    case 'NPS':
      return 'nps'
    case 'FWS':
      return 'fws'
    case 'BIA':
    case 'NTVALL':
    case 'NTVPIC':
      return 'tribal'
    case 'USBR':
      return 'reclamation'
    case 'ST':
      return 'state'
    case 'LG':
      return 'local'
    case 'PVT':
    case 'UND':
    case undefined:
      return 'private'
  }
  if (dept === 'DOD') return 'military'
  return 'otherFederal'
}

interface IdentifyResponse {
  results?: { attributes?: Record<string, string | undefined> }[]
  error?: unknown
}

export function parseIdentify(json: IdentifyResponse): LandResult {
  if (json.error || !json.results) throw new Error('Land status lookup failed')
  const hits = json.results.map((r) => r.attributes ?? {})
  if (hits.length === 0) return { kind: 'private' }
  const kind = landKindFor(hits[0].ADMIN_DEPT_CODE, hits[0].ADMIN_AGENCY_CODE)
  const names = new Set(
    hits.map((h) => h.ADMIN_UNIT_NAME?.trim() ?? '').filter((n) => !NO_NAME.has(n.toLowerCase())),
  )
  // Several overlapping units (e.g. jointly run forests) would be a guess, so name only a single one
  const unit = names.size === 1 ? [...names][0] : undefined
  return unit && unit !== LAND_KINDS[kind].label ? { kind, unit } : { kind }
}

/** States and territories the BLM data covers; Canada and Mexico are not */
const CANADA_MX = new Set(['AB', 'BC', 'MB', 'NB', 'NL', 'NS', 'NT', 'NU', 'ON', 'PE', 'QC', 'SK', 'YT', 'MX'])

export function landDataCovers(regionCode: string): boolean {
  return !CANADA_MX.has(regionCode)
}

const cache = new Map<string, Promise<LandResult>>()
const claimCache = new Map<string, Promise<number>>()
const key = (lat: number, lng: number) => `${lat.toFixed(4)},${lng.toFixed(4)}`

async function getJson<T>(url: string, timeoutMs: number): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return (await res.json()) as T
}

/** Who manages the land at this point. Cached; failures are not, so a retry can succeed. */
export function lookupLand(lat: number, lng: number): Promise<LandResult> {
  const k = key(lat, lng)
  let p = cache.get(k)
  if (!p) {
    const d = 0.01
    const params = new URLSearchParams({
      f: 'json',
      geometry: `${lng},${lat}`,
      geometryType: 'esriGeometryPoint',
      sr: '4326',
      layers: 'all:1',
      tolerance: '0',
      mapExtent: `${lng - d},${lat - d},${lng + d},${lat + d}`,
      imageDisplay: '100,100,96',
      returnGeometry: 'false',
    })
    p = getJson<IdentifyResponse>(`${SMA}/BLM_Natl_SMA_LimitedScale/MapServer/identify?${params}`, 15000).then(
      parseIdentify,
    )
    p.catch(() => cache.delete(k))
    cache.set(k, p)
  }
  return p
}

export const CLAIM_RADIUS_M = 500

/**
 * Active mining claims within CLAIM_RADIUS_M of the point. BLM's claims service
 * is slow and sometimes down, so this gives up after 12 seconds.
 */
export function countActiveClaims(lat: number, lng: number): Promise<number> {
  const k = key(lat, lng)
  let p = claimCache.get(k)
  if (!p) {
    const params = new URLSearchParams({
      f: 'json',
      geometry: `${lng},${lat}`,
      geometryType: 'esriGeometryPoint',
      inSR: '4326',
      distance: String(CLAIM_RADIUS_M),
      units: 'esriSRUnit_Meter',
      spatialRel: 'esriSpatialRelIntersects',
      returnCountOnly: 'true',
    })
    p = getJson<{ count?: number; error?: unknown }>(`${CLAIMS}?${params}`, 12000).then((json) => {
      if (typeof json.count !== 'number') throw new Error('Mining claim lookup failed')
      return json.count
    })
    p.catch(() => claimCache.delete(k))
    claimCache.set(k, p)
  }
  return p
}

/** Claims are staked on federal land open to mining; skip the slow query elsewhere */
export function claimsPossibleOn(kind: LandKind): boolean {
  return kind === 'blm' || kind === 'usfs' || kind === 'otherFederal' || kind === 'reclamation'
}
