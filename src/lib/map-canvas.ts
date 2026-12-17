import type { HoundingSite } from '../types'

/** Fraction of the viewport drawn (and queried) beyond each edge, so panning doesn't reveal blanks */
export const VIEW_PAD = 0.3

/** Map clicks that hit a pin, dot or cluster; other click handlers skip these */
export const handledClicks = new WeakSet<Event>()

const MAX_LAT = 85.0511287798

/**
 * Web Mercator position in [0, 1] world units, cached per site. Multiply by
 * 256 × 2^zoom for Leaflet pixel coordinates; this matches `map.project` but
 * skips its per-call allocations, which matters at 100k+ points per frame.
 */
const mercator = new WeakMap<HoundingSite, [number, number]>()

export function worldPosition(site: HoundingSite): [number, number] {
  let pos = mercator.get(site)
  if (!pos) {
    const lat = Math.max(-MAX_LAT, Math.min(MAX_LAT, site.lat))
    const sin = Math.sin((lat * Math.PI) / 180)
    pos = [0.5 + site.lng / 360, 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)]
    mercator.set(site, pos)
  }
  return pos
}

/** Pointy-top hex; `radius` = circumradius (center to vertex). */
export function drawPointyHex(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number): void {
  ctx.beginPath()
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i - Math.PI / 2
    const px = cx + radius * Math.cos(angle)
    const py = cy + radius * Math.sin(angle)
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
}

/**
 * Screen-space bucket grid over drawn points, rebuilt on each redraw, so hover
 * and click can find the nearest dot without scanning every site.
 */
export class PointGrid {
  private cells = new Map<number, number[]>()
  private readonly cell: number
  readonly xs: Float32Array
  readonly ys: Float32Array
  readonly sites: HoundingSite[] = []

  constructor(capacity: number, cell = 12) {
    this.cell = cell
    this.xs = new Float32Array(capacity)
    this.ys = new Float32Array(capacity)
  }

  get size() {
    return this.sites.length
  }

  add(site: HoundingSite, x: number, y: number) {
    const i = this.sites.length
    this.sites.push(site)
    this.xs[i] = x
    this.ys[i] = y
    const key = this.key(Math.floor(x / this.cell), Math.floor(y / this.cell))
    const bucket = this.cells.get(key)
    if (bucket) bucket.push(i)
    else this.cells.set(key, [i])
  }

  /** Indices of points within `radius` of (x, y), nearest first */
  near(x: number, y: number, radius: number): number[] {
    const r2 = radius * radius
    const found: { i: number; d: number }[] = []
    const span = Math.ceil(radius / this.cell)
    const cx = Math.floor(x / this.cell)
    const cy = Math.floor(y / this.cell)
    for (let gx = cx - span; gx <= cx + span; gx++) {
      for (let gy = cy - span; gy <= cy + span; gy++) {
        const bucket = this.cells.get(this.key(gx, gy))
        if (!bucket) continue
        for (const i of bucket) {
          const d = (this.xs[i] - x) ** 2 + (this.ys[i] - y) ** 2
          if (d <= r2) found.push({ i, d })
        }
      }
    }
    found.sort((a, b) => a.d - b.d)
    return found.map((f) => f.i)
  }

  private key(gx: number, gy: number) {
    return (gx + 32768) * 65536 + (gy + 32768)
  }
}
