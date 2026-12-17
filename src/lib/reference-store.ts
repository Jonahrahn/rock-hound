import { VERIFIED_SITES } from '../data/index'
import { fetchManifest, fetchRegion, type MrdsManifest, type MrdsRegion } from './mrds'
import { SiteIndex, SiteSnapshot } from './site-index'

/** Minimum time between map rebuilds while regions stream in */
const PUBLISH_MS = 400

export interface ReferenceState {
  sites: SiteSnapshot
  manifest: MrdsManifest | null
  loading: boolean
  error: string | null
  progress: { done: number; total: number } | null
}

/**
 * Loads USGS reference sites into one shared index, outside React.
 * Regions are fetched once and kept; a requested region is fetched first.
 * Components subscribe via useSyncExternalStore.
 */
export class ReferenceStore {
  private index = new SiteIndex(VERIFIED_SITES)
  private listeners = new Set<() => void>()
  private loaded = new Set<string>()
  private queue: MrdsRegion[] = []
  private running = false
  private pendingPriority: string | null = null
  /** The map view; regions it covers load before the rest */
  private focus: { south: number; west: number; north: number; east: number } | null = null
  private state: ReferenceState = {
    sites: new SiteSnapshot(this.index),
    manifest: null,
    loading: false,
    error: null,
    progress: null,
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getState = () => this.state

  private set(patch: Partial<ReferenceState>) {
    this.state = { ...this.state, ...patch }
    for (const l of this.listeners) l()
  }

  /** Start (or resume) loading every region, `priority` first. Safe to call repeatedly. */
  load(priority: string | null = null) {
    this.pendingPriority = priority
    if (this.state.manifest) {
      this.prioritise(priority)
      void this.drain()
      return
    }
    if (this.state.loading) return
    this.set({ loading: true, error: null })
    fetchManifest()
      .then((manifest) => {
        // Small regions first so the map fills in quickly
        this.queue = [...manifest.regions].sort((a, b) => a.count - b.count)
        this.set({ manifest })
        this.prioritise(this.pendingPriority)
        return this.drain()
      })
      .catch((e: unknown) => {
        this.set({ loading: false, error: errorMessage(e) })
      })
  }

  /** Tell the store what the map shows, so those regions load first */
  setFocus(view: { south: number; west: number; north: number; east: number } | null) {
    this.focus = view
  }

  private inFocus(region: MrdsRegion): boolean {
    const v = this.focus
    if (!v) return true
    const [s, w, n, e] = region.bbox
    return s <= v.north && n >= v.south && w <= v.east && e >= v.west
  }

  private prioritise(code: string | null) {
    if (!code) return
    const i = this.queue.findIndex((r) => r.code === code)
    if (i > 0) this.queue.unshift(...this.queue.splice(i, 1))
  }

  /**
   * Fetches queued regions in two waves: the priority region and those the map
   * shows, then everything else. Each wave fetches at once (HTTP/2 multiplexes
   * them) and indexes regions as they arrive. Rebuilding the map is the
   * expensive part, so a new snapshot is published at most every PUBLISH_MS
   * and at the end of each wave; progress updates are cheap.
   */
  private async drain() {
    if (this.running || this.queue.length === 0) return
    this.running = true
    const total = this.state.manifest?.regions.length ?? 0
    const version = this.state.manifest?.importedAt ?? ''
    const queued = this.queue.splice(0)
    const priority = queued[0]?.code === this.pendingPriority ? queued[0] : null
    const first = queued.filter((r) => r === priority || this.inFocus(r))
    const rest = queued.filter((r) => !first.includes(r))
    let lastPublish = performance.now()
    let failure: unknown = null

    this.set({ loading: true, error: null, progress: { done: this.loaded.size, total } })

    const fetchWave = (regions: MrdsRegion[]) =>
      Promise.all(
        regions.map(async (region) => {
          try {
            const sites = await fetchRegion(region, version)
            this.index.addBatch(sites)
            this.loaded.add(region.code)
          } catch (e) {
            // Re-queue so "Retry" picks up only what failed
            this.queue.push(region)
            failure ??= e
            return
          }
          const progress = { done: this.loaded.size, total }
          if (performance.now() - lastPublish > PUBLISH_MS) {
            lastPublish = performance.now()
            this.set({ sites: new SiteSnapshot(this.index), progress })
          } else {
            this.set({ progress })
          }
        }),
      )

    await fetchWave(first)
    if (rest.length > 0) {
      // Show what's on screen now, before the rest of the continent arrives
      lastPublish = performance.now()
      this.set({ sites: new SiteSnapshot(this.index) })
      await fetchWave(rest)
    }

    this.running = false
    this.set({
      sites: new SiteSnapshot(this.index),
      loading: false,
      progress: null,
      error: failure ? errorMessage(failure) : null,
    })
  }
}

function errorMessage(e: unknown): string {
  if (e instanceof TypeError) return 'Network error while loading USGS data.'
  return e instanceof Error ? e.message : 'Failed to load USGS data.'
}

export const referenceStore = new ReferenceStore()
