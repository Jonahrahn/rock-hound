import { describe, expect, it } from 'vitest'
import { MINERAL_FILTERS, VERIFIED_SITES } from './index'
import { REGION_BOUNDS } from './region-bounds'
import { regionName } from './regions'
import { guideEntryFor } from '../lib/mineral-guide'

const sites = VERIFIED_SITES
const each = <T>(list: T[], label: (x: T) => string) => list.map((x) => [label(x), x] as const)

/** Distance in meters between two sites (equirectangular is fine at this scale) */
function meters(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const x = ((b.lng - a.lng) * Math.PI) / 180 * Math.cos(((a.lat + b.lat) / 2) * (Math.PI / 180))
  const y = ((b.lat - a.lat) * Math.PI) / 180
  return Math.hypot(x, y) * 6371000
}

describe('curated sites', () => {
  it('have unique, URL-safe ids', () => {
    const ids = sites.map((s) => s.id)
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([])
    expect(ids.filter((id) => !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id))).toEqual([])
  })

  it('have unique names', () => {
    const names = sites.map((s) => s.name.toLowerCase())
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([])
  })

  it.each(each(sites, (s) => s.id))('%s is filed under a known region and sits inside it', (_, site) => {
    expect(regionName(site.state), `unknown region code ${site.state}`).not.toBe(site.state)
    const bounds = REGION_BOUNDS[site.state]
    expect(bounds, `no bounds for ${site.state}`).toBeDefined()
    const [south, west, north, east] = bounds
    const pad = 0.25
    expect(Number.isFinite(site.lat) && Number.isFinite(site.lng)).toBe(true)
    expect(site.lat, `latitude outside ${site.state}`).toBeGreaterThanOrEqual(south - pad)
    expect(site.lat, `latitude outside ${site.state}`).toBeLessThanOrEqual(north + pad)
    expect(site.lng, `longitude outside ${site.state}`).toBeGreaterThanOrEqual(west - pad)
    expect(site.lng, `longitude outside ${site.state}`).toBeLessThanOrEqual(east + pad)
  })

  it('are not stacked on top of each other', () => {
    const close: string[] = []
    for (let i = 0; i < sites.length; i++) {
      for (let j = i + 1; j < sites.length; j++) {
        if (meters(sites[i], sites[j]) < 150) close.push(`${sites[i].id} / ${sites[j].id}`)
      }
    }
    expect(close).toEqual([])
  })

  it.each(each(sites, (s) => s.id))('%s has the details its card needs', (_, site) => {
    expect(site.name.trim()).not.toBe('')
    expect(site.region.trim()).not.toBe('')
    expect(site.description?.trim(), 'description').toBeTruthy()
    expect(site.regulations.trim(), 'regulations').not.toBe('')
    expect(site.minerals.length, 'minerals').toBeGreaterThan(0)
    // "Unknown" is honest for a site whose land status hasn't been confirmed, never for a checked one
    if (site.lastChecked) expect(site.access).not.toBe('unknown')
    expect(site.difficulty).toBeDefined()
  })

  it.each(each(sites, (s) => s.id))('%s lists only minerals the field guide knows', (_, site) => {
    expect(site.minerals.filter((m) => !guideEntryFor(m))).toEqual([])
  })

  it.each(each(sites, (s) => s.id))('%s cites real https sources and a sane check date', (_, site) => {
    for (const source of site.sources ?? []) {
      expect(source.title.trim(), 'source title').not.toBe('')
      const url = new URL(source.url)
      expect(url.protocol, source.url).toBe('https:')
    }
    if (site.lastChecked !== undefined) {
      expect(site.lastChecked).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      const date = new Date(`${site.lastChecked}T00:00:00Z`)
      expect(Number.isNaN(date.getTime())).toBe(false)
      expect(date.getTime()).toBeLessThanOrEqual(Date.now() + 86400000)
      expect(site.sources?.length ?? 0, 'a checked site needs a source').toBeGreaterThan(0)
    }
  })
})

describe('mineral filters', () => {
  it('each open a field guide card', () => {
    expect(MINERAL_FILTERS.filter((f) => f !== 'All' && !guideEntryFor(f))).toEqual([])
  })
})
