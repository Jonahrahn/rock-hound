import type { HoundingSite } from '../types'

function geoKey(lat: number, lng: number): string {
  return `${Math.floor(lat)},${Math.floor(lng)}`
}

/** Mutable 1°×1° grid plus state and id lookups. Only ever grows. */
export class SiteIndex {
  private grid = new Map<string, HoundingSite[]>()
  private byState = new Map<string, HoundingSite[]>()
  private byId = new Map<string, HoundingSite>()
  private list: HoundingSite[] = []

  constructor(initial: HoundingSite[]) {
    this.addBatch(initial)
  }

  /** Adds sites not already present; returns how many were new */
  addBatch(sites: HoundingSite[]): number {
    let added = 0
    for (const site of sites) {
      if (this.byId.has(site.id)) continue
      this.byId.set(site.id, site)
      this.list.push(site)
      push(this.grid, geoKey(site.lat, site.lng), site)
      push(this.byState, site.state, site)
      added += 1
    }
    return added
  }

  get size(): number {
    return this.list.length
  }

  getById(id: string): HoundingSite | undefined {
    return this.byId.get(id)
  }

  /** Copy, so callers can't observe later additions */
  all(): HoundingSite[] {
    return this.list.slice()
  }

  queryState(state: string): HoundingSite[] {
    return this.byState.get(state)?.slice() ?? []
  }

  queryBounds(south: number, west: number, north: number, east: number): HoundingSite[] {
    const out: HoundingSite[] = []
    for (let lat = Math.floor(south); lat <= Math.floor(north); lat++) {
      for (let lng = Math.floor(west); lng <= Math.floor(east); lng++) {
        const bucket = this.grid.get(`${lat},${lng}`)
        if (!bucket) continue
        for (const site of bucket) {
          if (site.lat >= south && site.lat <= north && site.lng >= west && site.lng <= east) {
            out.push(site)
          }
        }
      }
    }
    return out
  }
}

function push<K>(map: Map<K, HoundingSite[]>, key: K, site: HoundingSite) {
  const bucket = map.get(key)
  if (bucket) bucket.push(site)
  else map.set(key, [site])
}

/**
 * Immutable handle on a SiteIndex at one point in time. A new snapshot is
 * created whenever sites are added, so React memo/effect dependencies on the
 * snapshot re-run exactly when the data changes.
 */
export class SiteSnapshot {
  private allCache: HoundingSite[] | null = null
  private readonly index: SiteIndex
  readonly size: number

  constructor(index: SiteIndex) {
    this.index = index
    this.size = index.size
  }

  getById(id: string) {
    return this.index.getById(id)
  }

  all() {
    this.allCache ??= this.index.all()
    return this.allCache
  }

  queryState(state: string) {
    return this.index.queryState(state)
  }

  queryBounds(south: number, west: number, north: number, east: number) {
    return this.index.queryBounds(south, west, north, east)
  }
}
