import { useEffect, useMemo, useState } from 'react'
import { useMap } from 'react-leaflet'
import { VIEW_PAD } from '../lib/map-canvas'
import { applySiteFilters, type SiteFilterParams } from '../lib/site-filters'
import type { SiteSnapshot } from '../lib/site-index'
import type { MapStyle } from '../types'
import { SiteCanvasLayer } from './SiteCanvasLayer'

interface MapSiteLayerProps {
  sites: SiteSnapshot
  filters: SiteFilterParams
  selectedId: string | null
  mapStyle: MapStyle
  onSelect: (id: string) => void
}

/** Feeds the canvas layer only the filtered sites in (and just around) the viewport */
export function MapSiteLayer({ sites, filters, selectedId, mapStyle, onSelect }: MapSiteLayerProps) {
  const map = useMap()
  const [view, setView] = useState(() => map.getBounds().pad(VIEW_PAD))

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const onMove = () => {
      clearTimeout(timer)
      timer = setTimeout(() => setView(map.getBounds().pad(VIEW_PAD)), 60)
    }
    map.on('moveend resize', onMove)
    return () => {
      map.off('moveend resize', onMove)
      clearTimeout(timer)
    }
  }, [map])

  // Re-runs immediately when data streams in or filters change; only panning is debounced
  const visible = useMemo(
    () =>
      applySiteFilters(
        sites.queryBounds(view.getSouth(), view.getWest(), view.getNorth(), view.getEast()),
        filters,
      ),
    [sites, filters, view],
  )

  return <SiteCanvasLayer sites={visible} selectedId={selectedId} mapStyle={mapStyle} onSelect={onSelect} />
}
