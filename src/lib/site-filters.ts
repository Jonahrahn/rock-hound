import { regionName } from '../data/regions'
import { siteMatchesMineral, siteMineralText } from '../data/sites'
import type { AccessLevel, Difficulty, HoundingSite } from '../types'

export interface SiteFilterParams {
  search: string
  mineralFilter: string
  stateFilter: string
  accessFilter: AccessLevel | 'all'
  difficultyFilter: Difficulty | 'all'
  verifiedOnly: boolean
}

/** True when any filter other than state is active */
export function needsFullFilter(params: SiteFilterParams): boolean {
  return (
    params.search.trim() !== '' ||
    params.mineralFilter !== 'All' ||
    params.accessFilter !== 'all' ||
    params.difficultyFilter !== 'all' ||
    params.verifiedOnly
  )
}

const searchText = new WeakMap<HoundingSite, string>()

function siteSearchText(site: HoundingSite): string {
  let text = searchText.get(site)
  if (text === undefined) {
    text =
      `${site.name} ${site.state} ${regionName(site.state)} ${site.region} ${siteMineralText(site)}`.toLowerCase()
    searchText.set(site, text)
  }
  return text
}

export function applySiteFilters(
  sites: HoundingSite[],
  params: SiteFilterParams,
): HoundingSite[] {
  const terms = params.search.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return sites.filter((site) => {
    if (params.verifiedOnly && site.tier === 'reference') return false
    if (params.stateFilter !== 'all' && site.state !== params.stateFilter) return false
    if (params.accessFilter !== 'all' && site.access !== params.accessFilter) return false
    if (params.difficultyFilter !== 'all' && site.difficulty !== params.difficultyFilter)
      return false
    if (!siteMatchesMineral(site, params.mineralFilter)) return false
    if (terms.length > 0) {
      const text = siteSearchText(site)
      if (!terms.every((t) => text.includes(t))) return false
    }
    return true
  })
}
