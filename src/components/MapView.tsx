import { MapContainer, ScaleControl, TileLayer, ZoomControl, Marker, Popup, useMap, useMapEvents } from 'react-leaflet'
import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import type { SiteFilterParams } from '../lib/site-filters'
import type { SiteSnapshot } from '../lib/site-index'
import type { MapStyle } from '../types'
import type { LatLng } from '../lib/geo'
import { TILES } from '../lib/tiles'
import { LAND_TILES } from '../lib/land-status'
import { handledClicks } from '../lib/map-canvas'
import { LandPopupContent } from './LandStatus'
import { MapSiteLayer } from './MapSiteLayer'
import { MapLegend } from './MapLegend'
import 'leaflet/dist/leaflet.css'

export interface ViewBounds {
  south: number
  west: number
  north: number
  east: number
}

/** A one-off camera move; a new `key` triggers it */
export type FlyTarget =
  | { key: number; bounds: [[number, number], [number, number]] }
  | { key: number; center: [number, number]; zoom: number }

interface MapViewProps {
  sites: SiteSnapshot
  filters: SiteFilterParams
  selectedId: string | null
  mapStyle: MapStyle
  userPosition: LatLng | null
  flyTarget: FlyTarget | null
  loadingPct: number | null
  showUsgs: boolean
  showLand: boolean
  onSelect: (id: string) => void
  onViewChange: (view: ViewBounds) => void
}

const isNarrow = () => window.matchMedia('(max-width: 900px)').matches

/** Space the details card/sheet covers, so we keep the selection visible beside it */
function cameraPadding(): { tl: L.PointExpression; br: L.PointExpression } {
  // Bottom sheet covers the lower part of the map (see .site-panel in index.css)
  if (isNarrow()) return { tl: [20, 64], br: [20, Math.round(80 + window.innerHeight * 0.14)] }
  return { tl: [48, 72], br: [440, 48] }
}

/**
 * Bring the selection into view. Sites already on screen just get nudged clear
 * of the details card (so the list beside the map doesn't reshuffle); sites
 * elsewhere — search results, shared links — get a fly-to.
 */
function FollowSelection({ sites, selectedId }: { sites: SiteSnapshot; selectedId: string | null }) {
  const map = useMap()
  const handled = useRef<string | null>(null)
  useEffect(() => {
    if (!selectedId) {
      handled.current = null
      return
    }
    if (handled.current === selectedId) return
    const site = sites.getById(selectedId)
    if (!site) return
    handled.current = selectedId
    const ll = L.latLng(site.lat, site.lng)
    const pad = cameraPadding()
    if (map.getBounds().contains(ll) && map.getZoom() >= 6) {
      map.panInside(ll, { paddingTopLeft: pad.tl, paddingBottomRight: pad.br })
    } else {
      const zoom = Math.max(map.getZoom(), 9)
      // Offset the target so it lands in the uncovered part of the map
      const br = L.point(pad.br)
      const tl = L.point(pad.tl)
      const offset = br.subtract(tl).divideBy(2)
      const target = map.unproject(map.project(ll, zoom).add(offset), zoom)
      map.flyTo(target, zoom, { duration: 0.8 })
    }
  }, [selectedId, sites, map])
  return null
}

function FlyController({ target }: { target: FlyTarget | null }) {
  const map = useMap()
  useEffect(() => {
    if (!target) return
    if ('bounds' in target) {
      map.flyToBounds(target.bounds, { padding: [40, 40], maxZoom: 10, duration: 0.8 })
    } else {
      map.flyTo(target.center, target.zoom, { duration: 0.8 })
    }
  }, [target, map])
  return null
}

function ViewReporter({ onChange }: { onChange: (v: ViewBounds) => void }) {
  const map = useMap()
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const report = () => {
      const b = map.getBounds()
      onChange({ south: b.getSouth(), west: b.getWest(), north: b.getNorth(), east: b.getEast() })
    }
    const onMove = () => {
      clearTimeout(timer)
      timer = setTimeout(report, 120)
    }
    report()
    map.on('moveend resize', onMove)
    return () => {
      map.off('moveend resize', onMove)
      clearTimeout(timer)
    }
  }, [map, onChange])
  return null
}

/** With the land layer on, clicking empty map shows who manages that spot */
function LandProbe() {
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(null)
  useMapEvents({
    click(e) {
      // Let the site layer claim clicks on pins and dots first
      setTimeout(() => {
        if (handledClicks.has(e.originalEvent)) return
        setPoint({ lat: e.latlng.lat, lng: e.latlng.lng })
      }, 0)
    },
  })
  if (!point) return null
  return (
    <Popup
      key={`${point.lat},${point.lng}`}
      position={[point.lat, point.lng]}
      className="land-popup-wrap"
      eventHandlers={{ remove: () => setPoint(null) }}
    >
      {/* The BLM data is US-only; "US" just marks the point as worth looking up */}
      <LandPopupContent point={{ ...point, state: 'US' }} />
    </Popup>
  )
}

function UserLocationMarker({ position }: { position: LatLng }) {
  const icon = useMemo(
    () =>
      L.divIcon({
        className: 'user-marker',
        html: '<span class="user-marker-pulse"></span>',
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      }),
    [],
  )
  return (
    <Marker position={[position.lat, position.lng]} icon={icon} zIndexOffset={1000}>
      <Popup>You are here</Popup>
    </Marker>
  )
}

export function MapView({
  sites,
  filters,
  selectedId,
  mapStyle,
  userPosition,
  flyTarget,
  loadingPct,
  showUsgs,
  showLand,
  onSelect,
  onViewChange,
}: MapViewProps) {
  const tile = TILES[mapStyle]

  return (
    <div className={`map-wrap style-${mapStyle}`}>
      {loadingPct != null && (
        <div className="map-load-banner" role="status">
          <span className="map-load-label">Loading USGS records… {loadingPct}%</span>
          <div className="map-load-bar">
            <span className="map-load-fill" style={{ width: `${loadingPct}%` }} />
          </div>
        </div>
      )}
      <MapContainer
        center={[40, -100]}
        zoom={isNarrow() ? 3 : 4}
        minZoom={3}
        maxBounds={[
          [5, -200],
          [80, -20],
        ]}
        maxBoundsViscosity={0.8}
        className="map"
        zoomControl={false}
        attributionControl
      >
        <TileLayer
          key={mapStyle}
          attribution={tile.attribution}
          url={tile.url}
          maxZoom={tile.maxZoom}
          crossOrigin="anonymous"
        />
        {showLand && (
          <TileLayer
            key={`land-${mapStyle}`}
            url={LAND_TILES.url}
            attribution={LAND_TILES.attribution}
            maxNativeZoom={LAND_TILES.maxNativeZoom}
            maxZoom={tile.maxZoom}
            opacity={mapStyle === 'satellite' ? 0.5 : 0.6}
            zIndex={2}
            className="land-tiles"
            crossOrigin="anonymous"
          />
        )}
        {showLand && <LandProbe />}
        <ZoomControl position="bottomright" />
        <ScaleControl position="bottomright" />
        <FollowSelection sites={sites} selectedId={selectedId} />
        <FlyController target={flyTarget} />
        <ViewReporter onChange={onViewChange} />
        {userPosition && <UserLocationMarker position={userPosition} />}
        <MapSiteLayer sites={sites} filters={filters} selectedId={selectedId} mapStyle={mapStyle} onSelect={onSelect} />
      </MapContainer>
      <MapLegend showUsgs={showUsgs} showLand={showLand} mapStyle={mapStyle} />
    </div>
  )
}
