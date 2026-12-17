export type AccessLevel = 'public' | 'fee' | 'permit' | 'private' | 'unknown'
export type Difficulty = 'easy' | 'moderate' | 'hard'
export type MapStyle = 'topo' | 'streets' | 'satellite'
export type SiteTier = 'verified' | 'reference'

export interface SiteSource {
  title: string
  url: string
}

export interface HoundingSite {
  id: string
  name: string
  lat: number
  lng: number
  /** Two-letter state / province code (MX for Mexico) */
  state: string
  region: string
  minerals: string[]
  /** Curated sites only; reference sites are summarised from their USGS fields */
  description?: string
  access: AccessLevel
  /** Unknown for USGS reference sites */
  difficulty?: Difficulty
  bestSeason?: string
  tools: string[]
  regulations: string
  /** Short field tip shown in the detail panel */
  tip?: string
  /** Curated sites: pages that back up the details, best first */
  sources?: SiteSource[]
  /** Curated sites: when the details were last checked against the sources (YYYY-MM-DD) */
  lastChecked?: string
  /** Curated sites become `verified` in data/index.ts */
  tier?: SiteTier
  /** Ore and gangue minerals recorded by USGS (reference sites) */
  associated?: string[]
  depositType?: string
  devStatus?: string
  mrdsGrade?: string
}
