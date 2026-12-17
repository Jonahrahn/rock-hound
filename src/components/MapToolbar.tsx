import { MAP_STYLES, TILES } from '../lib/tiles'
import type { MapStyle } from '../types'
import { DiceIcon, GemIcon, LandIcon, LocateIcon } from './icons'

interface MapToolbarProps {
  mapStyle: MapStyle
  locating: boolean
  located: boolean
  onMapStyleChange: (style: MapStyle) => void
  onNearMe: () => void
  onSurprise: () => void
  onOpenGuide: () => void
  showLand: boolean
  onToggleLand: () => void
}

export function MapToolbar({
  mapStyle,
  locating,
  located,
  onMapStyleChange,
  onNearMe,
  onSurprise,
  onOpenGuide,
  showLand,
  onToggleLand,
}: MapToolbarProps) {
  return (
    <div className="map-toolbar">
      <div className="toolbar-group">
        <button
          type="button"
          className={`toolbar-btn${located ? ' located' : ''}`}
          onClick={onNearMe}
          disabled={locating}
          title="Show sites near your location"
        >
          <LocateIcon />
          <span className="toolbar-label">{locating ? 'Locating…' : 'Near me'}</span>
        </button>
        <button
          type="button"
          className="toolbar-btn"
          onClick={onSurprise}
          title="Jump to a random curated dig"
        >
          <DiceIcon />
          <span className="toolbar-label">Surprise me</span>
        </button>
        <button
          type="button"
          className="toolbar-btn toolbar-guide"
          onClick={onOpenGuide}
          title="Photos and ID tips for every mineral on the map"
        >
          <GemIcon />
          <span className="toolbar-label">Mineral guide</span>
        </button>
        <button
          type="button"
          className={`toolbar-btn toolbar-land${showLand ? ' on' : ''}`}
          onClick={onToggleLand}
          aria-pressed={showLand}
          title="Shade public and private land (US)"
        >
          <LandIcon />
          <span className="toolbar-label">Land</span>
        </button>
      </div>
      <div className="toolbar-segment" role="radiogroup" aria-label="Base map">
        {MAP_STYLES.map((style) => (
          <button
            key={style}
            type="button"
            role="radio"
            aria-checked={mapStyle === style}
            className={mapStyle === style ? 'active' : undefined}
            onClick={() => onMapStyleChange(style)}
          >
            {TILES[style].label}
          </button>
        ))}
      </div>
    </div>
  )
}
