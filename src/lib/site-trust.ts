import type { HoundingSite } from '../types'
import { regionName } from '../data/regions'

export const REPO_URL = 'https://github.com/Jonahrahn/rock-hound'

/**
 * How far a curated site's details have been checked against its sources:
 * - checked: place, minerals and access confirmed (has lastChecked)
 * - partial: sources back some details, others (often the exact pin or current access) are unconfirmed
 * - unverified: no source confirmed it yet
 */
export type TrustLevel = 'checked' | 'partial' | 'unverified'

export function siteTrust(site: HoundingSite): TrustLevel | null {
  if (site.tier === 'reference') return null
  if (site.lastChecked) return 'checked'
  return site.sources?.length ? 'partial' : 'unverified'
}

const MONTH = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })

/** "Dec 2026" for "2026-12-16" */
export function formatChecked(date: string): string {
  const d = new Date(`${date}T00:00:00Z`)
  return Number.isNaN(d.getTime()) ? date : MONTH.format(d)
}

export function trustLabel(site: HoundingSite): string | null {
  switch (siteTrust(site)) {
    case 'checked':
      return `Checked ${formatChecked(site.lastChecked!)}`
    case 'partial':
      return 'Partly checked'
    case 'unverified':
      return 'Not yet verified'
    default:
      return null
  }
}

export function trustDetail(site: HoundingSite): string | null {
  switch (siteTrust(site)) {
    case 'checked':
      return `Details checked against these sources in ${formatChecked(site.lastChecked!)}. Rules and fees change, so confirm before you go.`
    case 'partial':
      return 'These sources back up some details, but not all: the exact spot or current access may be off. Confirm before you go.'
    case 'unverified':
      return 'We haven’t confirmed this site against an official or published source yet. Treat it as a lead and check access before you go.'
    default:
      return null
  }
}

/** Opens the "Suggest a site" issue form, filled in as a correction to this site */
export function reportProblemUrl(site: HoundingSite): string {
  const params = new URLSearchParams({
    template: 'suggest-a-site.yml',
    title: `Correction: ${site.name}`,
    kind: 'Correction to an existing site',
    name: `${site.name} (${site.id})`,
    location: `${site.lat.toFixed(4)}, ${site.lng.toFixed(4)} · ${[site.region, regionName(site.state)].filter(Boolean).join(', ')}`,
    minerals: site.minerals.join(', '),
    details: 'What’s wrong or out of date:\n\n',
  })
  return `${REPO_URL}/issues/new?${params}`
}
