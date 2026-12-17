import { useEffect, useRef } from 'react'
import type { HoundingSite } from '../types'
import { regionName } from '../data/regions'
import { MineralPixel } from './MineralPixel'
import { Logo } from './Logo'
import { CloseIcon, PinIcon } from './icons'

interface TripBarProps {
  open: boolean
  sites: HoundingSite[]
  onClose: () => void
  onSelect: (id: string) => void
  onRemove: (id: string) => void
  onCopy: () => void
  onDownloadGpx: () => void
  onShowOnMap: () => void
}

export function TripBar({
  open,
  sites,
  onClose,
  onSelect,
  onRemove,
  onCopy,
  onDownloadGpx,
  onShowOnMap,
}: TripBarProps) {
  const closeRef = useRef<HTMLButtonElement>(null)

  // Move focus into the drawer when it opens, and back to the page when it closes
  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    return () => previous?.focus?.()
  }, [open])

  if (!open) return null

  return (
    <div className="drawer-layer">
      <div className="drawer-scrim" onClick={onClose} aria-hidden="true" />
      <aside className="trip-drawer" role="dialog" aria-modal="true" aria-labelledby="trip-title">
        <header className="trip-header">
          <div>
            <h2 id="trip-title">Your trip</h2>
            <p>
              {sites.length === 0
                ? 'Nothing saved yet'
                : `${sites.length} ${sites.length === 1 ? 'stop' : 'stops'} · saved in this browser`}
            </p>
          </div>
          <button ref={closeRef} type="button" className="icon-btn" onClick={onClose} aria-label="Close trip">
            <CloseIcon size={18} />
          </button>
        </header>

        {sites.length === 0 ? (
          <div className="trip-empty">
            <Logo size={88} />
            <p>
              Tap <strong>Add to trip</strong> on any site to plan a day out. Then download a GPX for your
              GPS or phone.
            </p>
          </div>
        ) : (
          <>
            <ol className="trip-list">
              {sites.map((site, i) => (
                <li key={site.id} className="trip-item">
                  <span className="trip-step" aria-hidden="true">
                    {i + 1}
                  </span>
                  <button type="button" className="trip-item-main" onClick={() => onSelect(site.id)}>
                    <span className="trip-item-name">{site.name}</span>
                    <span className="trip-item-sub">
                      {site.minerals[0] && <MineralPixel mineral={site.minerals[0]} size={14} />}
                      {[site.minerals.slice(0, 2).join(', '), regionName(site.state)].filter(Boolean).join(' · ')}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="icon-btn small"
                    onClick={() => onRemove(site.id)}
                    aria-label={`Remove ${site.name} from trip`}
                    title="Remove"
                  >
                    <CloseIcon size={14} />
                  </button>
                </li>
              ))}
            </ol>
            <footer className="trip-footer">
              <button type="button" className="action-primary" onClick={onDownloadGpx}>
                Download GPX
              </button>
              <button type="button" className="action" onClick={onCopy}>
                Copy list
              </button>
              <button type="button" className="action" onClick={onShowOnMap}>
                <PinIcon size={15} />
                Map
              </button>
            </footer>
          </>
        )}
      </aside>
    </div>
  )
}
