import { useCallback, useEffect, useState } from 'react'
import type { HoundingSite } from '../types'

const LEGACY_KEY = 'rock-hounding-saved'
const STORAGE_KEY = 'rock-hound:trip'

interface TripState {
  ids: string[]
  /** Copy of each saved site, so the trip works before USGS data has loaded */
  sites: Record<string, HoundingSite>
}

const ACCESS = new Set(['public', 'fee', 'permit', 'private', 'unknown'])
const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []

/** Rebuild a stored site defensively: storage can be stale, hand-edited, or corrupt */
function sanitizeSite(raw: unknown): HoundingSite | null {
  if (!raw || typeof raw !== 'object') return null
  const s = raw as Record<string, unknown>
  if (typeof s.id !== 'string' || typeof s.name !== 'string') return null
  if (!Number.isFinite(s.lat) || !Number.isFinite(s.lng)) return null
  return {
    id: s.id,
    name: s.name.slice(0, 200),
    lat: s.lat as number,
    lng: s.lng as number,
    state: typeof s.state === 'string' ? s.state.slice(0, 3) : '',
    region: typeof s.region === 'string' ? s.region.slice(0, 200) : '',
    minerals: strings(s.minerals),
    associated: strings(s.associated),
    access: ACCESS.has(s.access as string) ? (s.access as HoundingSite['access']) : 'unknown',
    tools: strings(s.tools),
    regulations: typeof s.regulations === 'string' ? s.regulations : '',
    tier: s.tier === 'reference' ? 'reference' : 'verified',
  }
}

function loadTrip(): TripState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<TripState>
      const ids = strings(parsed.ids).slice(0, 500)
      const sites: Record<string, HoundingSite> = {}
      const stored = parsed.sites && typeof parsed.sites === 'object' ? parsed.sites : {}
      for (const id of ids) {
        const site = sanitizeSite((stored as Record<string, unknown>)[id])
        if (site && site.id === id) sites[id] = site
      }
      return { ids: [...new Set(ids)], sites }
    }
    const legacy = localStorage.getItem(LEGACY_KEY)
    if (legacy) return { ids: [...new Set(strings(JSON.parse(legacy)))], sites: {} }
  } catch {
    // Corrupt storage: start fresh
  }
  return { ids: [], sites: {} }
}

export function useSavedSites(resolve: (id: string) => HoundingSite | undefined) {
  const [trip, setTrip] = useState(loadTrip)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(trip))
    } catch {
      // Private mode or quota exceeded: keep the trip in memory only
    }
  }, [trip])

  const toggle = useCallback((site: HoundingSite) => {
    setTrip((prev) => {
      if (prev.ids.includes(site.id)) {
        const { [site.id]: _removed, ...sites } = prev.sites
        void _removed
        return { ids: prev.ids.filter((id) => id !== site.id), sites }
      }
      return { ids: [...prev.ids, site.id], sites: { ...prev.sites, [site.id]: site } }
    })
  }, [])

  const remove = useCallback((id: string) => {
    setTrip((prev) => {
      const { [id]: _removed, ...sites } = prev.sites
      void _removed
      return { ids: prev.ids.filter((x) => x !== id), sites }
    })
  }, [])

  const isSaved = useCallback((id: string) => trip.ids.includes(id), [trip.ids])

  const savedSites: HoundingSite[] = []
  for (const id of trip.ids) {
    const site = trip.sites[id] ?? resolve(id)
    if (site) savedSites.push(site)
  }

  return { savedIds: trip.ids, savedSites, toggle, remove, isSaved }
}
