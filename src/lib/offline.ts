import type { HoundingSite } from '../types'
import { claimsPossibleOn, countActiveClaims, landDataCovers, lookupLand } from './land-status'
import { guideEntryFor, guidePhoto, HERO_SIZES, heroSrcSet, photoUrl } from './mineral-guide'

/** True once the service worker controls the page, so fetched files are kept for offline use */
export function offlineSupported(): boolean {
  return 'serviceWorker' in navigator && navigator.serviceWorker.controller != null
}

/** Load an image the way the page would, so the service worker keeps the same file */
function warmImage(src: string, srcset?: string, sizes?: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.referrerPolicy = 'no-referrer'
    img.onload = img.onerror = () => resolve()
    if (sizes) img.sizes = sizes
    if (srcset) img.srcset = srcset
    img.src = src
  })
}

/**
 * Fetches what a trip needs with no signal: land status and mining claims for
 * each stop, and photos of the minerals found there. Map tiles are not
 * downloaded in bulk (the tile providers don't allow it); the ones you've
 * viewed are kept by the service worker.
 */
export async function prepareTripForOffline(
  sites: HoundingSite[],
  onProgress: (done: number, total: number) => void,
): Promise<{ failed: number }> {
  let done = 0
  let failed = 0
  onProgress(0, sites.length)
  for (const site of sites) {
    const jobs: Promise<unknown>[] = []
    if (landDataCovers(site.state)) {
      jobs.push(
        lookupLand(site.lat, site.lng).then((land) => {
          // BLM's claims service is often slow or down; the card copes, so don't count it as a failure
          if (claimsPossibleOn(land.kind)) return countActiveClaims(site.lat, site.lng).catch(() => 0)
        }),
      )
    }
    const names = [...site.minerals, ...(site.associated ?? [])]
    const seen = new Set<string>()
    for (const name of names) {
      const entry = guideEntryFor(name)
      if (!entry || seen.has(entry.id)) continue
      seen.add(entry.id)
      const photo = guidePhoto(entry)
      if (!photo) continue
      jobs.push(warmImage(photoUrl(photo, 120)))
      jobs.push(warmImage(photoUrl(photo, 960), heroSrcSet(photo), HERO_SIZES))
    }
    const results = await Promise.allSettled(jobs)
    if (results.some((r) => r.status === 'rejected')) failed++
    onProgress(++done, sites.length)
  }
  return { failed }
}
