import { useMemo } from 'react'
import type { HoundingSite } from '../types'
import { distanceMiles, type LatLng } from '../lib/geo'
import { applySiteFilters, needsFullFilter, type SiteFilterParams } from '../lib/site-filters'

export type SortMode = 'recommended' | 'distance' | 'name'

interface FilterOptions {
  sites: HoundingSite[]
  filters: SiteFilterParams
  userPosition: LatLng | null
  /** Map centre: "recommended" lists curated digs first, each group nearest the centre */
  center: LatLng | null
  sort: SortMode
  /** Only this many are sorted in full and returned */
  limit: number
}

const nameKeys = new WeakMap<HoundingSite, string>()
function nameKey(site: HoundingSite): string {
  let key = nameKeys.get(site)
  if (key === undefined) {
    key = site.name.toLowerCase()
    nameKeys.set(site, key)
  }
  return key
}
const byName = (a: HoundingSite, b: HoundingSite) => {
  const x = nameKey(a)
  const y = nameKey(b)
  return x < y ? -1 : x > y ? 1 : 0
}

/** Equirectangular distance²: plenty for ranking, far cheaper than haversine on 100k sites */
function nearestFirst(sites: HoundingSite[], center: LatLng, limit: number): HoundingSite[] {
  const k = Math.cos((center.lat * Math.PI) / 180)
  const keyed = sites.map((site) => {
    const dx = (site.lng - center.lng) * k
    const dy = site.lat - center.lat
    return { site, d: dx * dx + dy * dy }
  })
  keyed.sort((a, b) => a.d - b.d)
  return keyed.slice(0, limit).map((x) => x.site)
}

function recommended(sites: HoundingSite[], center: LatLng | null, limit: number): HoundingSite[] {
  const curated: HoundingSite[] = []
  const reference: HoundingSite[] = []
  for (const site of sites) (site.tier === 'reference' ? reference : curated).push(site)
  const order = (list: HoundingSite[], n: number) =>
    center ? nearestFirst(list, center, n) : list.sort(byName).slice(0, n)
  const top = order(curated, limit)
  return top.length >= limit ? top : top.concat(order(reference, limit - top.length))
}

export function useFilteredSites({ sites, filters, userPosition, center, sort, limit }: FilterOptions) {
  return useMemo(() => {
    const matched =
      needsFullFilter(filters) || filters.stateFilter !== 'all' ? applySiteFilters(sites, filters) : sites

    let listed: HoundingSite[]
    if (sort === 'distance' && userPosition) listed = nearestFirst(matched, userPosition, limit)
    else if (sort === 'name') listed = [...matched].sort(byName).slice(0, limit)
    else listed = recommended(matched, center, limit)

    const distanceMap = new Map<string, number>()
    if (userPosition) {
      for (const site of listed) distanceMap.set(site.id, distanceMiles(userPosition, site))
    }

    let curatedCount = 0
    for (const site of matched) if (site.tier !== 'reference') curatedCount += 1
    return { sites: listed, total: matched.length, curatedCount, distanceMap }
  }, [sites, filters, userPosition, center, sort, limit])
}
