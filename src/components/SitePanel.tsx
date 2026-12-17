import type { HoundingSite } from '../types'
import { formatDistance } from '../lib/geo'
import { ACCESS_LONG } from '../lib/labels'
import { describeReferenceSite, mrdsRecordUrl } from '../lib/mrds'
import { googleMapsUrl } from '../lib/trip-export'
import { regionName } from '../data/regions'
import { reportProblemUrl, siteTrust, trustDetail, trustLabel } from '../lib/site-trust'
import { MineralChip, MineralNameList } from './MineralChip'
import { LandStatusSection } from './LandStatus'
import { AlertIcon, CheckIcon, CloseIcon, DirectionsIcon, ExternalIcon, LinkIcon, PinIcon, PlusIcon } from './icons'

interface SitePanelProps {
  site: HoundingSite | null
  distanceMi: number | null
  isSaved: boolean
  onToggleSave: () => void
  onClose: () => void
  onCopyCoords: () => void
  onShare: () => void
  onOpenMineral: (id: string, label: string) => void
}

function formatCoord(value: number, pos: string, neg: string): string {
  return `${Math.abs(value).toFixed(4)}°${value < 0 ? neg : pos}`
}

export function SitePanel({
  site,
  distanceMi,
  isSaved,
  onToggleSave,
  onClose,
  onCopyCoords,
  onShare,
  onOpenMineral,
}: SitePanelProps) {
  if (!site) return null

  const isReference = site.tier === 'reference'
  const description = site.description ?? describeReferenceSite(site)
  const placeLabel = [site.region, regionName(site.state)].filter(Boolean).join(', ')
  const recordUrl = mrdsRecordUrl(site)
  const trust = siteTrust(site)

  return (
    // Keyed by site so switching sites starts scrolled to the top
    <section key={site.id} className="site-panel" aria-label={`Details for ${site.name}`}>
      <header className="panel-header">
        <div className="panel-title">
          <span className="panel-kicker">
            {isReference ? 'USGS record' : 'Curated dig'}
            {distanceMi != null && <span> · {formatDistance(distanceMi)} away</span>}
          </span>
          {trust && (
            <span className={`trust-badge trust-${trust}`}>
              {trust === 'checked' ? <CheckIcon size={12} /> : <AlertIcon size={12} />}
              {trustLabel(site)}
            </span>
          )}
          <h2>{site.name}</h2>
          <p className="panel-place">{placeLabel}</p>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close details">
          <CloseIcon size={18} />
        </button>
      </header>

      <div className="panel-actions">
        <button
          type="button"
          className={`action-primary${isSaved ? ' saved' : ''}`}
          onClick={onToggleSave}
          aria-pressed={isSaved}
        >
          {isSaved ? <CheckIcon /> : <PlusIcon />}
          {isSaved ? 'On your trip' : 'Add to trip'}
        </button>
        <a className="action" href={googleMapsUrl(site)} target="_blank" rel="noopener noreferrer">
          <DirectionsIcon />
          Directions
        </a>
        <button type="button" className="action" onClick={onShare}>
          <LinkIcon />
          Share
        </button>
      </div>

      {isReference && (
        <p className="panel-warning">
          <AlertIcon size={16} />
          <span>
            A USGS mine or prospect record, not a vetted collecting site. It may be private
            land, an active claim, or a hazardous old working.
          </span>
        </p>
      )}

      <dl className="panel-facts">
        <div>
          <dt>Access</dt>
          <dd className={`access-${site.access}`}>{ACCESS_LONG[site.access]}</dd>
        </div>
        {site.difficulty && (
          <div>
            <dt>Difficulty</dt>
            <dd className={`diff-${site.difficulty}`}>{site.difficulty}</dd>
          </div>
        )}
        {site.bestSeason && !isReference && (
          <div className="wide">
            <dt>Best season</dt>
            <dd>{site.bestSeason}</dd>
          </div>
        )}
        {site.mrdsGrade && (
          <div>
            <dt title="USGS MRDS record grade, A is the most complete">Record grade</dt>
            <dd>{site.mrdsGrade}</dd>
          </div>
        )}
      </dl>

      {site.tip && (
        <p className="panel-tip">
          <strong>Field tip</strong>
          {site.tip}
        </p>
      )}

      <p className="panel-description">{description}</p>

      <LandStatusSection site={site} />

      <div className="panel-section">
        <h3 className="panel-section-head">
          {isReference ? 'Commodities' : 'What you’ll find'}
          <small>Tap for photos &amp; facts</small>
        </h3>
        <ul className="mineral-tags">
          {site.minerals.map((m) => (
            <li key={m}>
              <MineralChip name={m} onOpen={onOpenMineral} />
            </li>
          ))}
        </ul>
        {site.associated && site.associated.length > 0 && (
          <p className="associated">
            <span>Also recorded:</span> <MineralNameList names={site.associated} onOpen={onOpenMineral} />
          </p>
        )}
      </div>

      <div className="panel-section">
        <h3>Bring</h3>
        <ul className="tool-list">
          {site.tools.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </div>

      <div className="panel-section">
        <h3>Location</h3>
        <div className="coords-row">
          <PinIcon size={16} />
          <code>
            {formatCoord(site.lat, 'N', 'S')}, {formatCoord(site.lng, 'E', 'W')}
          </code>
          <button type="button" className="text-btn" onClick={onCopyCoords}>
            Copy
          </button>
        </div>
        {recordUrl && (
          <a className="text-link" href={recordUrl} target="_blank" rel="noopener noreferrer">
            Full USGS record <ExternalIcon size={13} />
          </a>
        )}
      </div>

      <div className={`panel-section regulations${isReference ? ' caution' : ''}`}>
        <h3>Rules &amp; safety</h3>
        <p>{site.regulations}</p>
      </div>

      {trust && (
        <div className={`panel-section site-sources trust-${trust}`}>
          <h3>Sources</h3>
          <p className="site-sources-note">{trustDetail(site)}</p>
          {site.sources && site.sources.length > 0 && (
            <ul>
              {site.sources.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer">
                    {s.title} <ExternalIcon size={12} />
                  </a>
                </li>
              ))}
            </ul>
          )}
          <a className="text-link report-link" href={reportProblemUrl(site)} target="_blank" rel="noopener noreferrer">
            Report a problem or update <ExternalIcon size={13} />
          </a>
        </div>
      )}
    </section>
  )
}
