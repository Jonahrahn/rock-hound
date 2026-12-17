import { useEffect, useRef } from 'react'
import { useMap } from 'react-leaflet'
import L from 'leaflet'
import type { HoundingSite, MapStyle } from '../types'
import { PointGrid, VIEW_PAD, handledClicks, worldPosition } from '../lib/map-canvas'
import { dotRadius, drawCuratedPin, drawDotHighlight, makeDotSprite, pinRadius } from '../lib/site-draw'

/** Below this zoom, clicking a crowded spot zooms in instead of picking one record */
const CROWD_ZOOM = 9
/** Records within this many px of the cursor count as "crowded" */
const CROWD_RADIUS = 10
const CROWD_MIN = 4

interface SiteCanvasLayerProps {
  sites: HoundingSite[]
  selectedId: string | null
  mapStyle: MapStyle
  onSelect: (id: string) => void
}

interface Pin {
  site: HoundingSite
  x: number
  y: number
}

/** Everything about the last full draw; positions are in canvas (CSS px) coordinates */
interface Frame {
  topLeft: L.Point
  center: L.LatLng
  zoom: number
  width: number
  height: number
  grid: PointGrid
  pins: Pin[]
}

type Hover =
  | { kind: 'pin'; pin: Pin }
  | { kind: 'dot'; index: number }
  | { kind: 'crowd'; x: number; y: number; count: number }
  | null

type PrivateMap = { _getNewPixelOrigin(center: L.LatLng, zoom: number): L.Point }

const coarsePointer = () => window.matchMedia('(pointer: coarse)').matches

/**
 * USGS records as small translucent dots, curated digs as gold pins on top.
 * Two stacked canvases: the dots only redraw when the view or data change;
 * pins and highlights redraw on hover and selection.
 */
export function SiteCanvasLayer({ sites, selectedId, mapStyle, onSelect }: SiteCanvasLayerProps) {
  const map = useMap()
  const latest = useRef({ sites, selectedId, mapStyle, onSelect })
  const redraw = useRef<{ full: () => void; top: () => void }>({ full: () => {}, top: () => {} })
  const drawn = useRef<{ sites: HoundingSite[] | null; mapStyle: MapStyle | null }>({ sites: null, mapStyle: null })

  useEffect(() => {
    latest.current = { sites, selectedId, mapStyle, onSelect }
    if (drawn.current.sites !== sites || drawn.current.mapStyle !== mapStyle) redraw.current.full()
    else redraw.current.top()
  }, [sites, selectedId, mapStyle, onSelect])

  useEffect(() => {
    const wrap = L.DomUtil.create('div', 'site-canvas-layer leaflet-zoom-animated')
    const dots = L.DomUtil.create('canvas', '', wrap) as HTMLCanvasElement
    const top = L.DomUtil.create('canvas', '', wrap) as HTMLCanvasElement
    map.getPanes().overlayPane.appendChild(wrap)
    const container = map.getContainer()
    const tooltip = L.tooltip({ direction: 'top', className: 'site-tooltip', opacity: 1, offset: [0, -6] })

    let frame: Frame | null = null
    let hover: Hover = null
    let selectedIndex = -1
    let sprite: { key: string; image: HTMLCanvasElement; size: number } | null = null
    let pending: 'full' | 'top' | null = null
    let raf: number | null = null

    const dprNow = () => Math.min(window.devicePixelRatio || 1, 2)

    const findSelected = () => {
      selectedIndex = -1
      const id = latest.current.selectedId
      if (!frame || !id) return
      const { sites: list } = frame.grid
      for (let i = 0; i < list.length; i++) {
        if (list[i].id === id) {
          selectedIndex = i
          return
        }
      }
    }

    const drawFull = () => {
      const { sites, mapStyle } = latest.current
      drawn.current = { sites, mapStyle }
      const zoom = map.getZoom()
      const view = map.getSize()
      const pad = view.multiplyBy(VIEW_PAD).round()
      const width = view.x + pad.x * 2
      const height = view.y + pad.y * 2
      const topLeft = map.containerPointToLayerPoint(pad.multiplyBy(-1))
      const dpr = dprNow()

      L.DomUtil.setPosition(wrap, topLeft)
      for (const canvas of [dots, top]) {
        canvas.width = Math.round(width * dpr)
        canvas.height = Math.round(height * dpr)
        canvas.style.width = `${width}px`
        canvas.style.height = `${height}px`
      }

      const key = `${mapStyle}|${zoom}|${dpr}`
      if (sprite?.key !== key) sprite = { key, ...makeDotSprite(mapStyle, zoom, dpr) }
      const half = sprite.size / 2

      const scale = 256 * 2 ** zoom
      const origin = map.getPixelOrigin()
      const ox = origin.x + topLeft.x
      const oy = origin.y + topLeft.y
      const margin = pinRadius(zoom) * 2

      const grid = new PointGrid(sites.length)
      const pins: Pin[] = []
      const ctx = dots.getContext('2d')!
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)

      for (const site of sites) {
        const [mx, my] = worldPosition(site)
        const x = mx * scale - ox
        const y = my * scale - oy
        if (x < -margin || y < -margin || x > width + margin || y > height + margin) continue
        if (site.tier !== 'reference') {
          pins.push({ site, x, y })
          continue
        }
        ctx.drawImage(sprite.image, x - half, y - half, sprite.size, sprite.size)
        grid.add(site, x, y)
      }

      // Pins sorted north to south so lower ones overlap upper ones naturally
      pins.sort((a, b) => a.y - b.y)
      frame = { topLeft, center: map.getCenter(), zoom, width, height, grid, pins }
      hover = null
      findSelected()
      drawTop()
    }

    const drawTop = () => {
      if (!frame) return
      const dpr = dprNow()
      const ctx = top.getContext('2d')!
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, frame.width, frame.height)
      const { grid, pins, zoom } = frame
      const selectedId = latest.current.selectedId

      if (hover?.kind === 'crowd') {
        ctx.beginPath()
        ctx.arc(hover.x, hover.y, CROWD_RADIUS + 6, 0, Math.PI * 2)
        ctx.fillStyle = 'rgba(255, 250, 240, 0.18)'
        ctx.fill()
        ctx.setLineDash([3, 3])
        ctx.lineWidth = 1.5
        ctx.strokeStyle = 'rgba(255, 250, 240, 0.9)'
        ctx.stroke()
        ctx.setLineDash([])
      }
      if (hover?.kind === 'dot' && hover.index !== selectedIndex) {
        drawDotHighlight(ctx, grid.xs[hover.index], grid.ys[hover.index], zoom, false)
      }
      if (selectedIndex >= 0) {
        drawDotHighlight(ctx, grid.xs[selectedIndex], grid.ys[selectedIndex], zoom, true)
      }

      const hoverId = hover?.kind === 'pin' ? hover.pin.site.id : null
      const rank = (p: Pin) => (p.site.id === selectedId ? 2 : p.site.id === hoverId ? 1 : 0)
      for (const pin of [...pins].sort((a, b) => rank(a) - rank(b))) {
        const state = pin.site.id === selectedId ? 'selected' : pin.site.id === hoverId ? 'hover' : 'normal'
        drawCuratedPin(ctx, pin.x, pin.y, pin.site.minerals[0] ?? 'Quartz', state, pinRadius(zoom))
      }
    }

    const schedule = (kind: 'full' | 'top') => {
      if (pending !== 'full') pending = kind
      raf ??= requestAnimationFrame(() => {
        raf = null
        const kindNow = pending
        pending = null
        if (kindNow === 'full') drawFull()
        else if (kindNow === 'top') {
          findSelected()
          drawTop()
        }
      })
    }
    redraw.current = { full: () => schedule('full'), top: () => schedule('top') }

    // Mirror Leaflet's own canvas renderer: scale the last bitmap during zoom, redraw at the end
    const updateTransform = (center: L.LatLng, zoom: number) => {
      if (!frame) return
      const scale = map.getZoomScale(zoom, frame.zoom)
      const viewHalf = map.getSize().multiplyBy(0.5 + VIEW_PAD)
      const offset = viewHalf
        .multiplyBy(-scale)
        .add(map.project(frame.center, zoom))
        .subtract((map as unknown as PrivateMap)._getNewPixelOrigin(center, zoom))
      L.DomUtil.setTransform(wrap, offset, scale)
    }
    const onZoomAnim = (e: L.ZoomAnimEvent) => updateTransform(e.center, e.zoom)
    const onZoom = () => updateTransform(map.getCenter(), map.getZoom())

    const pick = (e: L.LeafletMouseEvent): Hover => {
      if (!frame) return null
      const x = e.layerPoint.x - frame.topLeft.x
      const y = e.layerPoint.y - frame.topLeft.y
      const slop = coarsePointer() ? 8 : 0

      let best: Pin | null = null
      let bestD = (pinRadius(frame.zoom) + 4 + slop) ** 2
      for (const pin of frame.pins) {
        const d = (pin.x - x) ** 2 + (pin.y - y) ** 2
        if (d < bestD) {
          bestD = d
          best = pin
        }
      }
      if (best) return { kind: 'pin', pin: best }

      if (frame.zoom < CROWD_ZOOM) {
        const crowd = frame.grid.near(x, y, CROWD_RADIUS + slop)
        if (crowd.length >= CROWD_MIN) return { kind: 'crowd', x, y, count: crowd.length }
      }
      const near = frame.grid.near(x, y, Math.max(7, dotRadius(frame.zoom) + 4) + slop)
      return near.length ? { kind: 'dot', index: near[0] } : null
    }

    const sameHover = (a: Hover, b: Hover) => {
      if (a === null || b === null) return a === b
      if (a.kind === 'pin' && b.kind === 'pin') return a.pin === b.pin
      if (a.kind === 'dot' && b.kind === 'dot') return a.index === b.index
      if (a.kind === 'crowd' && b.kind === 'crowd') return Math.hypot(a.x - b.x, a.y - b.y) < 3
      return false
    }

    const setHover = (next: Hover) => {
      if (sameHover(hover, next)) return
      hover = next
      schedule('top')
      if (!next || !frame) {
        container.classList.remove('site-hover')
        map.closeTooltip(tooltip)
        return
      }
      container.classList.add('site-hover')
      const at = (x: number, y: number) =>
        map.layerPointToLatLng(L.point(x + frame!.topLeft.x, y + frame!.topLeft.y))
      if (next.kind === 'pin') {
        tooltip
          .setLatLng(at(next.pin.x, next.pin.y - pinRadius(frame.zoom)))
          .setContent(siteTooltip(next.pin.site, 'Curated dig'))
      } else if (next.kind === 'dot') {
        const { grid } = frame
        tooltip
          .setLatLng(at(grid.xs[next.index], grid.ys[next.index] - 4))
          .setContent(siteTooltip(grid.sites[next.index], 'USGS record'))
      } else {
        tooltip
          .setLatLng(at(next.x, next.y - CROWD_RADIUS - 4))
          .setContent(
            `<span class="site-tooltip-kicker">USGS records</span>` +
              `<strong>${next.count.toLocaleString()} mines &amp; prospects here</strong>` +
              `<span class="site-tooltip-sub">Click to zoom in</span>`,
          )
      }
      map.openTooltip(tooltip)
    }

    const onMouseMove = (e: L.LeafletMouseEvent) => setHover(pick(e))
    const clearHover = () => setHover(null)

    const onClick = (e: L.LeafletMouseEvent) => {
      const hit = pick(e)
      if (!hit || !frame) return
      handledClicks.add(e.originalEvent)
      if (hit.kind === 'pin') latest.current.onSelect(hit.pin.site.id)
      else if (hit.kind === 'dot') latest.current.onSelect(frame.grid.sites[hit.index].id)
      else {
        setHover(null)
        map.flyTo(e.latlng, Math.min(frame.zoom + 3, 12), { duration: 0.6 })
      }
    }

    const onZoomStart = () => setHover(null)
    const onMoveEnd = () => schedule('full')

    map.on('zoomanim', onZoomAnim)
    map.on('zoom', onZoom)
    map.on('zoomstart', onZoomStart)
    map.on('moveend viewreset resize', onMoveEnd)
    map.on('click', onClick)
    map.on('mousemove', onMouseMove)
    map.on('mouseout', clearHover)
    schedule('full')

    return () => {
      map.off('zoomanim', onZoomAnim)
      map.off('zoom', onZoom)
      map.off('zoomstart', onZoomStart)
      map.off('moveend viewreset resize', onMoveEnd)
      map.off('click', onClick)
      map.off('mousemove', onMouseMove)
      map.off('mouseout', clearHover)
      container.classList.remove('site-hover')
      map.closeTooltip(tooltip)
      if (raf != null) cancelAnimationFrame(raf)
      redraw.current = { full: () => {}, top: () => {} }
      drawn.current = { sites: null, mapStyle: null }
      L.DomUtil.remove(wrap)
    }
  }, [map])

  return null
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function siteTooltip(site: HoundingSite, kicker: string): string {
  const minerals = escapeHtml(site.minerals.slice(0, 3).join(' · '))
  return (
    `<span class="site-tooltip-kicker">${kicker}</span>` +
    `<strong>${escapeHtml(site.name)}</strong>` +
    (minerals ? `<span class="site-tooltip-sub">${minerals}</span>` : '')
  )
}
