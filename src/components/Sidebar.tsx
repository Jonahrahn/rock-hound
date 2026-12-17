import type { CSSProperties, ReactNode } from 'react'
import type { AccessLevel, Difficulty, HoundingSite } from '../types'
import type { SortMode } from '../hooks/useFilteredSites'
import { formatDistance } from '../lib/geo'
import { colorForSite } from '../lib/mineral-colors'
import { regionGroup, regionName } from '../data/regions'
import { ACCESS_SHORT } from '../lib/labels'
import { MineralPixel } from './MineralPixel'
import { Logo } from './Logo'
import { BackpackIcon, CloseIcon, GemIcon, SearchIcon } from './icons'
import { guideEntryFor, guidePhoto, photoUrl } from '../lib/mineral-guide'

export type ListMode = 'view' | 'search' | 'region'

interface SidebarProps {
  sites: HoundingSite[]
  total: number
  curatedCount: number
  listMode: ListMode
  verifiedCount: number
  referenceTotal: number
  usgsEnabled: boolean
  usgsProgress: { done: number; total: number } | null
  usgsError: string | null
  selectedId: string | null
  search: string
  mineralFilter: string
  stateFilter: string
  accessFilter: AccessLevel | 'all'
  difficultyFilter: Difficulty | 'all'
  sort: SortMode
  savedCount: number
  hasLocation: boolean
  mineralFilters: readonly string[]
  regions: string[]
  distanceMap: Map<string, number>
  onSearchChange: (v: string) => void
  onMineralFilter: (v: string) => void
  onStateFilter: (v: string) => void
  onAccessFilter: (v: AccessLevel | 'all') => void
  onDifficultyFilter: (v: Difficulty | 'all') => void
  onSortChange: (v: SortMode) => void
  onUsgsEnabled: (v: boolean) => void
  onRetryUsgs: () => void
  onClearFilters: () => void
  onFitResults: () => void
  onOpenTrip: () => void
  onOpenGuide: (id: string | null) => void
  onSelect: (id: string) => void
}

const REGION_GROUPS = ['United States', 'Canada', 'Mexico'] as const

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button type="button" className={`chip${active ? ' active' : ''}`} aria-pressed={active} onClick={onClick}>
      {children}
    </button>
  )
}

export function Sidebar(props: SidebarProps) {
  const {
    sites,
    total,
    curatedCount,
    listMode,
    verifiedCount,
    referenceTotal,
    usgsEnabled,
    usgsProgress,
    usgsError,
    selectedId,
    search,
    mineralFilter,
    stateFilter,
    accessFilter,
    difficultyFilter,
    sort,
    savedCount,
    hasLocation,
    mineralFilters,
    regions,
    distanceMap,
  } = props

  const hasActiveFilters =
    search !== '' ||
    mineralFilter !== 'All' ||
    stateFilter !== 'all' ||
    accessFilter !== 'all' ||
    difficultyFilter !== 'all'

  const progressPct = usgsProgress
    ? Math.round((usgsProgress.done / Math.max(1, usgsProgress.total)) * 100)
    : null

  const noun = total === 1 ? 'site' : 'sites'
  const heading =
    listMode === 'search'
      ? `${total.toLocaleString()} ${total === 1 ? 'match' : 'matches'}`
      : listMode === 'region'
        ? `${total.toLocaleString()} ${noun} in ${regionName(stateFilter)}`
        : `${total.toLocaleString()} ${noun} in view`

  return (
    <aside className="sidebar">
      <header className="sidebar-header">
        <div className="brand">
          <Logo className="brand-logo" size={46} />
          <div>
            <h1>Rock Hound</h1>
            <p>
              {verifiedCount} curated digs
              {usgsEnabled && referenceTotal > 0 && ` · ${Math.floor(referenceTotal / 1000)}k USGS records`}
            </p>
          </div>
        </div>
        <button type="button" className="trip-open-btn" onClick={props.onOpenTrip}>
          <BackpackIcon size={15} />
          Trip
          <span className={`trip-count${savedCount > 0 ? ' has' : ''}`}>{savedCount}</span>
        </button>
      </header>

      <div className="sidebar-controls">
        <div className="search-field">
          <SearchIcon size={16} />
          <input
            type="text"
            inputMode="search"
            enterKeyHint="search"
            aria-label="Search sites, minerals, or places"
            placeholder="Search minerals, places, sites…"
            value={search}
            maxLength={80}
            onChange={(e) => props.onSearchChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && search) {
                e.preventDefault()
                props.onSearchChange('')
              }
            }}
          />
          {search && (
            <button
              type="button"
              className="search-clear"
              aria-label="Clear search"
              onClick={() => props.onSearchChange('')}
            >
              <CloseIcon size={14} />
            </button>
          )}
        </div>

        <div className="chip-row" role="group" aria-label="Quick filters">
          <Chip
            active={accessFilter === 'public'}
            onClick={() => props.onAccessFilter(accessFilter === 'public' ? 'all' : 'public')}
          >
            Public land
          </Chip>
          <Chip
            active={accessFilter === 'fee'}
            onClick={() => props.onAccessFilter(accessFilter === 'fee' ? 'all' : 'fee')}
          >
            Fee digs
          </Chip>
          <Chip
            active={difficultyFilter === 'easy'}
            onClick={() => props.onDifficultyFilter(difficultyFilter === 'easy' ? 'all' : 'easy')}
          >
            Easy
          </Chip>
        </div>

        <div className="filter-row">
          <label>
            <span>Region</span>
            <select value={stateFilter} onChange={(e) => props.onStateFilter(e.target.value)}>
              <option value="all">All of North America</option>
              {REGION_GROUPS.map((group) => {
                const codes = regions.filter((c) => regionGroup(c) === group)
                if (codes.length === 0) return null
                return (
                  <optgroup key={group} label={group}>
                    {codes.map((code) => (
                      <option key={code} value={code}>
                        {regionName(code)}
                      </option>
                    ))}
                  </optgroup>
                )
              })}
            </select>
          </label>
          <label>
            <span>Sort</span>
            <select value={sort} onChange={(e) => props.onSortChange(e.target.value as SortMode)}>
              <option value="recommended">Recommended</option>
              <option value="distance" disabled={!hasLocation}>
                Nearest{hasLocation ? '' : ' (use Near me)'}
              </option>
              <option value="name">A–Z</option>
            </select>
          </label>
        </div>

        <details className="mineral-details" open={mineralFilter !== 'All' || undefined}>
          <summary>
            <MineralPixel mineral={mineralFilter} size={18} />
            <span>
              Mineral{' '}
              <span className="mineral-summary-value">
                {mineralFilter === 'All' ? 'Any' : mineralFilter}
              </span>
            </span>
          </summary>
          <div className="mineral-grid" role="group" aria-label="Filter by mineral">
            {mineralFilters.map((m) => (
              <button
                key={m}
                type="button"
                className={`mineral-chip${mineralFilter === m ? ' active' : ''}`}
                aria-pressed={mineralFilter === m}
                onClick={() => props.onMineralFilter(m)}
              >
                <MineralPixel mineral={m} size={16} />
                <span>{m === 'All' ? 'Any' : m}</span>
              </button>
            ))}
          </div>
          <GuideTeaser mineral={mineralFilter} onOpen={props.onOpenGuide} />
        </details>

        <div className="usgs-panel">
          <label className="switch-row">
            <span className="switch-text">
              <strong>USGS mine &amp; prospect records</strong>
              <small>Public-domain reference data. Not a permit — always verify access.</small>
            </span>
            <input
              type="checkbox"
              role="switch"
              className="switch"
              checked={usgsEnabled}
              onChange={(e) => props.onUsgsEnabled(e.target.checked)}
            />
          </label>
          {usgsEnabled && progressPct != null && (
            <div
              className="usgs-progress"
              role="progressbar"
              aria-label="Loading USGS records"
              aria-valuenow={progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <span style={{ width: `${progressPct}%` }} />
            </div>
          )}
          {usgsEnabled && usgsError && (
            <div className="usgs-error" role="alert">
              <p>{usgsError}</p>
              <button type="button" onClick={props.onRetryUsgs}>
                Retry
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="results-head">
        <p aria-live="polite">
          <strong>{heading}</strong>
          {curatedCount > 0 && total > curatedCount && <span> · {curatedCount} curated</span>}
        </p>
        <div className="results-actions">
          {listMode !== 'view' && total > 0 && (
            <button type="button" className="text-btn" onClick={props.onFitResults}>
              Show on map
            </button>
          )}
          {hasActiveFilters && (
            <button type="button" className="text-btn" onClick={props.onClearFilters}>
              Clear
            </button>
          )}
        </div>
      </div>

      <ul className="site-list">
        {sites.length === 0 ? (
          <li className="empty-list">
            <Logo size={56} />
            <p>
              {listMode === 'view'
                ? hasActiveFilters
                  ? 'Nothing here matches your filters. Pan, zoom out, or clear filters.'
                  : 'Nothing in this part of the map. Zoom out or pan around.'
                : 'No matches. Try a mineral, a state, or fewer filters.'}
            </p>
          </li>
        ) : (
          sites.map((site) => (
            <SiteRow
              key={site.id}
              site={site}
              active={selectedId === site.id}
              distance={distanceMap.get(site.id)}
              onSelect={props.onSelect}
            />
          ))
        )}
        {total > sites.length && (
          <li className="list-more">
            Showing {sites.length} of {total.toLocaleString()}.{' '}
            {listMode === 'view' ? 'Zoom in or add filters to see the rest.' : 'Refine your search to narrow it down.'}
          </li>
        )}
      </ul>
    </aside>
  )
}

function SiteRow({
  site,
  active,
  distance,
  onSelect,
}: {
  site: HoundingSite
  active: boolean
  distance: number | undefined
  onSelect: (id: string) => void
}) {
  const curated = site.tier !== 'reference'
  const mineral = site.minerals[0] ?? 'Quartz'
  const place = [site.region, site.state].filter(Boolean).join(', ')
  return (
    <li>
      <button
        type="button"
        className={`site-row${active ? ' active' : ''}${curated ? ' curated' : ''}`}
        aria-current={active || undefined}
        onClick={() => onSelect(site.id)}
      >
        <span
          className="site-row-tile"
          style={{ '--tile': colorForSite(site.minerals) } as CSSProperties}
          aria-hidden="true"
        >
          <MineralPixel mineral={mineral} size={22} />
        </span>
        <span className="site-row-body">
          <span className="site-row-title">
            <span className="site-row-name">{site.name}</span>
            {distance != null && <span className="site-row-distance">{formatDistance(distance)}</span>}
          </span>
          <span className="site-row-place">{place}</span>
          <span className="site-row-meta">
            {curated ? (
              <span className="tag tag-curated">Curated</span>
            ) : (
              <span className="tag">USGS{site.devStatus && site.devStatus !== 'Unknown' ? ` · ${site.devStatus}` : ''}</span>
            )}
            {site.access !== 'unknown' && (
              <span className={`tag access-${site.access}`}>{ACCESS_SHORT[site.access]}</span>
            )}
            {site.difficulty && <span className={`tag diff-${site.difficulty}`}>{site.difficulty}</span>}
            <span className="site-row-minerals">{site.minerals.slice(0, 3).join(' · ')}</span>
          </span>
        </span>
      </button>
    </li>
  )
}

/** "About amethyst" link under the mineral filter, with a photo */
function GuideTeaser({ mineral, onOpen }: { mineral: string; onOpen: (id: string | null) => void }) {
  const entry = mineral === 'All' ? undefined : guideEntryFor(mineral)
  if (!entry) {
    return (
      <button type="button" className="guide-teaser" onClick={() => onOpen(null)}>
        <span className="guide-teaser-icon">
          <GemIcon size={16} />
        </span>
        <span>
          <strong>Mineral field guide</strong>
          <small>Photos and ID tips for 120+ minerals and rocks</small>
        </span>
      </button>
    )
  }
  const photo = guidePhoto(entry)
  return (
    <button type="button" className="guide-teaser" onClick={() => onOpen(entry.id)}>
      {photo && (
        <img src={photoUrl(photo, 120)} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" crossOrigin="anonymous" />
      )}
      <span>
        <strong>About {entry.name.toLowerCase()}</strong>
        <small>{entry.about.split('. ')[0].replace(/\.$/, '')}.</small>
      </span>
    </button>
  )
}
