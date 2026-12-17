import { useState, type CSSProperties } from 'react'
import { dotLegendColor } from '../lib/site-draw'
import type { MapStyle } from '../types'

/** Explains the two marker types; collapses to a single button */
export function MapLegend({ showUsgs, mapStyle }: { showUsgs: boolean; mapStyle: MapStyle }) {
  const [open, setOpen] = useState(() => !window.matchMedia('(max-width: 900px)').matches)
  const dotStyle = {
    '--dot': dotLegendColor(mapStyle),
    '--dot-halo': 'rgba(0, 0, 0, 0.5)',
  } as CSSProperties

  return (
    <div className={`map-legend${open ? '' : ' collapsed'}`}>
      <button
        type="button"
        className="map-legend-toggle"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        Legend
      </button>
      {open && (
        <ul>
          <li>
            <span className="legend-pin" aria-hidden="true" />
            <span>
              <strong>Curated dig</strong>
              <small>Field-tested, with access notes</small>
            </span>
          </li>
          {showUsgs && (
            <li>
              <span className="legend-dots" style={dotStyle} aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span>
                <strong>USGS record</strong>
                <small>Mine or prospect · hover for details</small>
              </span>
            </li>
          )}
        </ul>
      )}
    </div>
  )
}
