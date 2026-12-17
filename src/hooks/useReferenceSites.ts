import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { referenceStore } from '../lib/reference-store'

/**
 * All sites (curated + USGS reference) as an immutable snapshot that changes
 * as regions stream in. Loading starts when `enabled` and is never undone:
 * turning USGS off just filters reference sites out, so turning it back on
 * is instant.
 */
export function useReferenceSites(
  enabled: boolean,
  priorityRegion: string | null,
  view: { south: number; west: number; north: number; east: number } | null,
) {
  const state = useSyncExternalStore(referenceStore.subscribe, referenceStore.getState)

  // Regions on screen load first; the store reads this when it starts fetching
  useEffect(() => {
    referenceStore.setFocus(view)
  }, [view])

  useEffect(() => {
    if (enabled) referenceStore.load(priorityRegion)
  }, [enabled, priorityRegion])

  const retry = useCallback(() => referenceStore.load(priorityRegion), [priorityRegion])

  return { ...state, retry }
}
