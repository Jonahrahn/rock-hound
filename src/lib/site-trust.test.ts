import { describe, expect, it } from 'vitest'
import type { HoundingSite } from '../types'
import { formatChecked, reportProblemUrl, siteTrust } from './site-trust'

const site: HoundingSite = {
  id: 'garnet-hill',
  name: 'Garnet Hill',
  lat: 39.2851,
  lng: -114.9512,
  state: 'NV',
  region: 'Ely',
  minerals: ['Garnet', 'Rhyolite'],
  access: 'public',
  tools: [],
  regulations: '',
}

describe('site trust', () => {
  it('ranks sites by how well they were checked', () => {
    expect(siteTrust({ ...site, tier: 'reference' })).toBeNull()
    expect(siteTrust(site)).toBe('unverified')
    expect(siteTrust({ ...site, sources: [{ title: 'BLM', url: 'https://blm.gov' }] })).toBe('partial')
    expect(siteTrust({ ...site, sources: [{ title: 'BLM', url: 'https://blm.gov' }], lastChecked: '2026-12-16' })).toBe(
      'checked',
    )
  })

  it('shows the check date as a month', () => {
    expect(formatChecked('2026-12-16')).toBe('Dec 2026')
  })

  it('pre-fills the issue form as a correction', () => {
    const url = new URL(reportProblemUrl(site))
    expect(url.pathname).toBe('/Jonahrahn/rock-hound/issues/new')
    expect(url.searchParams.get('template')).toBe('suggest-a-site.yml')
    expect(url.searchParams.get('kind')).toBe('Correction to an existing site')
    expect(url.searchParams.get('name')).toBe('Garnet Hill (garnet-hill)')
    expect(url.searchParams.get('location')).toBe('39.2851, -114.9512 · Ely, Nevada')
  })
})
