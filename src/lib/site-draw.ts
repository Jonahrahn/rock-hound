import { ART_SIZE, PIXEL_ART, resolveMineralArtKey } from '../data/mineral-pixels'
import type { MapStyle } from '../types'
import { drawPointyHex } from './map-canvas'

/** Screen radius of a curated-site pin; smaller when zoomed out so they don't pile up */
export function pinRadius(zoom: number): number {
  if (zoom <= 4) return 9
  if (zoom <= 6) return 10.5
  return 12
}

/** USGS dot radius in CSS pixels: tiny when zoomed out, easier to hit when zoomed in */
export function dotRadius(zoom: number): number {
  if (zoom <= 4) return 1.1
  if (zoom <= 5) return 1.35
  if (zoom <= 6) return 1.7
  if (zoom <= 8) return 2.2
  if (zoom <= 10) return 3
  if (zoom <= 12) return 3.8
  return 4.5
}

interface DotStyle {
  core: string
  halo: string
}

/** Dark dots on the light basemaps, light dots on satellite imagery */
const DOT_STYLES: Record<MapStyle, DotStyle> = {
  topo: { core: '74, 32, 96', halo: '255, 250, 240' },
  streets: { core: '74, 32, 96', halo: '255, 250, 240' },
  satellite: { core: '255, 238, 205', halo: '20, 12, 4' },
}

/** Legend swatch colour: a lighter tint, since the legend card itself is dark */
export function dotLegendColor(style: MapStyle): string {
  return style === 'satellite' ? `rgb(${DOT_STYLES.satellite.core})` : '#a77bc9'
}

/**
 * Pre-renders one dot so the layer can stamp it with drawImage, which is far
 * faster than building an arc path for each of 100k+ points.
 */
export function makeDotSprite(style: MapStyle, zoom: number, dpr: number): { image: HTMLCanvasElement; size: number } {
  const r = dotRadius(zoom)
  const { core, halo } = DOT_STYLES[style]
  // Zoomed out, dots overlap heavily: drop the halo and lean on transparency
  const haloWidth = zoom <= 6 ? 0 : zoom <= 8 ? 0.7 : 1.1
  const alpha = zoom <= 4 ? 0.24 : zoom <= 5 ? 0.34 : zoom <= 6 ? 0.5 : zoom <= 9 ? 0.7 : 0.88
  const size = Math.ceil((r + haloWidth) * 2 + 2)
  const image = document.createElement('canvas')
  image.width = Math.ceil(size * dpr)
  image.height = Math.ceil(size * dpr)
  const ctx = image.getContext('2d')!
  ctx.scale(dpr, dpr)
  const c = size / 2
  if (haloWidth > 0) {
    ctx.beginPath()
    ctx.arc(c, c, r + haloWidth, 0, Math.PI * 2)
    ctx.fillStyle = `rgba(${halo}, ${alpha * 0.75})`
    ctx.fill()
  }
  ctx.beginPath()
  ctx.arc(c, c, r, 0, Math.PI * 2)
  ctx.fillStyle = `rgba(${core}, ${alpha})`
  ctx.fill()
  return { image, size }
}

/** Ring drawn around a hovered or selected USGS dot */
export function drawDotHighlight(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  zoom: number,
  selected: boolean,
): void {
  const r = dotRadius(zoom) + (selected ? 5 : 3.5)
  ctx.save()
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = selected ? 'rgba(242, 211, 91, 0.35)' : 'rgba(255, 250, 240, 0.25)'
  ctx.fill()
  ctx.lineWidth = selected ? 2.5 : 2
  ctx.strokeStyle = selected ? '#f2d35b' : '#fffaf0'
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)'
  ctx.shadowBlur = 4
  ctx.stroke()
  ctx.restore()
  ctx.beginPath()
  ctx.arc(x, y, Math.max(2.5, dotRadius(zoom)), 0, Math.PI * 2)
  ctx.fillStyle = selected ? '#2a2219' : '#4a2060'
  ctx.fill()
}

export function drawMineralGlyph(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  mineral: string,
  size: number,
): void {
  const pixels = PIXEL_ART[resolveMineralArtKey(mineral)] ?? PIXEL_ART.Quartz
  const scale = size / ART_SIZE
  const ox = cx - size / 2
  // Art is 12 rows tall inside a 14-row box
  const oy = cy - size / 2 + scale
  for (const [x, y, fill] of pixels) {
    ctx.fillStyle = fill
    ctx.fillRect(ox + x * scale, oy + y * scale, Math.ceil(scale), Math.ceil(scale))
  }
}

/** Gold hex badge with the site's mineral glyph: the curated-dig marker */
export function drawCuratedPin(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  mineral: string,
  state: 'normal' | 'hover' | 'selected',
  radius: number,
): void {
  const r = state === 'normal' ? radius : radius + 3
  ctx.save()
  ctx.shadowColor = state === 'selected' ? 'rgba(242, 211, 91, 0.9)' : 'rgba(0, 0, 0, 0.55)'
  ctx.shadowBlur = state === 'selected' ? 14 : 6
  ctx.shadowOffsetY = state === 'selected' ? 0 : 2
  drawPointyHex(ctx, cx, cy, r)
  const grad = ctx.createLinearGradient(cx, cy - r, cx, cy + r)
  grad.addColorStop(0, '#f6dc72')
  grad.addColorStop(1, '#c08f1a')
  ctx.fillStyle = grad
  ctx.fill()
  ctx.restore()

  drawPointyHex(ctx, cx, cy, r)
  ctx.strokeStyle = state === 'selected' ? '#fff6d8' : '#3a2c12'
  ctx.lineWidth = state === 'selected' ? 2.5 : 1.5
  ctx.stroke()

  const inner = r - (r < 11 ? 2.75 : 3.5)
  drawPointyHex(ctx, cx, cy, inner)
  ctx.fillStyle = '#2a2219'
  ctx.fill()
  drawMineralGlyph(ctx, cx, cy, mineral, inner * 1.45)
}
