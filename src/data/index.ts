import type { HoundingSite } from '../types'
import { SITES as CURATED, MINERAL_FILTERS, siteMatchesMineral } from './sites'

export { MINERAL_FILTERS, siteMatchesMineral }

/** Hand-curated, field-ready dig sites */
export const VERIFIED_SITES: HoundingSite[] = CURATED.map((s) => ({
  ...s,
  tier: 'verified' as const,
}))

/** Regions that have at least one curated site */
export const CURATED_REGIONS = [...new Set(CURATED.map((s) => s.state))].sort()
