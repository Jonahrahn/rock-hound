import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { MapView, type FlyTarget, type ViewBounds } from './components/MapView'
import { MapToolbar } from './components/MapToolbar'
import { MineralGuide, type GuideState } from './components/MineralGuide'
import { Sidebar, type ListMode } from './components/Sidebar'
import { SitePanel } from './components/SitePanel'
import { TripBar } from './components/TripBar'
import { CURATED_REGIONS, MINERAL_FILTERS, VERIFIED_SITES } from './data/index'
import { sortRegions } from './data/regions'
import { useFilteredSites, type SortMode } from './hooks/useFilteredSites'
import { useGeolocation } from './hooks/useGeolocation'
import { useReferenceSites } from './hooks/useReferenceSites'
import { useSavedSites } from './hooks/useSavedSites'
import { useStoredState } from './hooks/useStoredState'
import { useOnline } from './hooks/useOnline'
import { distanceMiles, type LatLng } from './lib/geo'
import { guideEntryFor, guideFilterFor, type MineralGuideEntry } from './lib/mineral-guide'
import { applySiteFilters, type SiteFilterParams } from './lib/site-filters'
import { MAP_STYLES } from './lib/tiles'
import { downloadFile, tripAsGpx, tripAsText } from './lib/trip-export'
import type { AccessLevel, Difficulty, MapStyle } from './types'

const SIDEBAR_LIST_CAP = 150
const MAX_ID_LENGTH = 120

/** Reads `#site=<id>`; anything malformed is ignored rather than crashing the app */
function siteIdFromHash(): string | null {
  const match = /^#site=([^&]{1,360})$/.exec(window.location.hash)
  if (!match) return null
  try {
    const id = decodeURIComponent(match[1]).trim()
    return id && id.length <= MAX_ID_LENGTH ? id : null
  } catch {
    return null
  }
}

const isMapStyle = (v: unknown): v is MapStyle => MAP_STYLES.includes(v as MapStyle)
const isNarrow = () => window.matchMedia('(max-width: 900px)').matches

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

function App() {
  const [selectedId, setSelectedId] = useState<string | null>(siteIdFromHash)
  const [search, setSearch] = useState('')
  const [mineralFilter, setMineralFilter] = useState('All')
  const [stateFilter, setStateFilter] = useState('all')
  const [accessFilter, setAccessFilter] = useState<AccessLevel | 'all'>('all')
  const [difficultyFilter, setDifficultyFilter] = useState<Difficulty | 'all'>('all')
  const [sort, setSort] = useState<SortMode>('recommended')
  const [usgsEnabled, setUsgsEnabled] = useStoredState('rock-hound:usgs', true, (v) => typeof v === 'boolean')
  const [mapStyle, setMapStyle] = useStoredState<MapStyle>('rock-hound:map-style', 'topo', isMapStyle)
  const online = useOnline()
  const [showLand, setShowLand] = useStoredState('rock-hound:land', false, (v) => typeof v === 'boolean')
  const [view, setView] = useState<ViewBounds | null>(null)
  const [flyTarget, setFlyTarget] = useState<FlyTarget | null>(null)
  const [tripOpen, setTripOpen] = useState(false)
  const [guide, setGuide] = useState<GuideState | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<number | undefined>(undefined)
  const tripOpenRef = useRef(tripOpen)
  useEffect(() => {
    tripOpenRef.current = tripOpen
  }, [tripOpen])

  const { position, loading: locating, locate } = useGeolocation()
  // A shared link to a USGS record should open even with USGS records switched off
  const linkNeedsUsgs = selectedId?.startsWith('mrds-') ?? false
  const reference = useReferenceSites(usgsEnabled || linkNeedsUsgs, stateFilter === 'all' ? null : stateFilter, view)
  const { sites: allSites } = reference
  const trip = useSavedSites((id) => allSites.getById(id))

  // Typing in search re-filters 100k+ records; keep the input responsive
  const deferredSearch = useDeferredValue(search)
  const searching = deferredSearch.trim() !== ''

  const filters = useMemo<SiteFilterParams>(
    () => ({
      search: deferredSearch,
      mineralFilter,
      stateFilter,
      accessFilter,
      difficultyFilter,
      verifiedOnly: !usgsEnabled,
    }),
    [deferredSearch, mineralFilter, stateFilter, accessFilter, difficultyFilter, usgsEnabled],
  )

  // The list follows the map, unless you search or pick a region
  const listMode: ListMode = searching ? 'search' : stateFilter !== 'all' ? 'region' : 'view'
  const listPool = useMemo(() => {
    if (listMode === 'region') return allSites.queryState(stateFilter)
    if (listMode === 'search' || !view) return allSites.all()
    return allSites.queryBounds(view.south, view.west, view.north, view.east)
  }, [listMode, stateFilter, view, allSites])

  const center = useMemo<LatLng | null>(
    () => (view ? { lat: (view.south + view.north) / 2, lng: (view.west + view.east) / 2 } : null),
    [view],
  )

  const { sites: listed, total, curatedCount, distanceMap } = useFilteredSites({
    sites: listPool,
    filters,
    userPosition: position,
    center,
    sort,
    limit: SIDEBAR_LIST_CAP,
  })

  // Guide entries recorded at sites in view, for the guide's "found near here" answer
  const guideOpen = guide !== null
  const guideNearby = useMemo(() => {
    if (!guideOpen || !view) return null
    const ids = new Set<string>()
    for (const site of allSites.queryBounds(view.south, view.west, view.north, view.east)) {
      for (const name of site.minerals) {
        const entry = guideEntryFor(name)
        if (entry) ids.add(entry.id)
      }
      for (const name of site.associated ?? []) {
        const entry = guideEntryFor(name)
        if (entry) ids.add(entry.id)
      }
    }
    return ids
  }, [guideOpen, view, allSites])

  const regions = useMemo(
    () => sortRegions([...CURATED_REGIONS, ...(reference.manifest?.regions.map((r) => r.code) ?? [])]),
    [reference.manifest],
  )

  const selectedSite = useMemo(
    () => (selectedId ? (allSites.getById(selectedId) ?? null) : null),
    [selectedId, allSites],
  )

  // Keep the URL shareable: #site=<id>
  useEffect(() => {
    const hash = selectedId ? `#site=${encodeURIComponent(selectedId)}` : ''
    if (window.location.hash !== hash) {
      history.replaceState(null, '', `${window.location.pathname}${window.location.search}${hash}`)
    }
  }, [selectedId])

  useEffect(() => {
    const onHashChange = () => setSelectedId(siteIdFromHash())
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      if (tripOpenRef.current) setTripOpen(false)
      else setSelectedId(null)
    }
    window.addEventListener('hashchange', onHashChange)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('hashchange', onHashChange)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  const showToast = useCallback((msg: string) => {
    window.clearTimeout(toastTimer.current)
    setToast(msg)
    toastTimer.current = window.setTimeout(() => setToast(null), 3200)
  }, [])

  const fly = useCallback((target: Omit<FlyTarget, 'key'>) => {
    setFlyTarget({ ...target, key: Date.now() } as FlyTarget)
  }, [])

  const fitTo = useCallback(
    (points: LatLng[]) => {
      if (points.length === 0) return
      let [s, w, n, e] = [90, 180, -90, -180]
      for (const p of points) {
        s = Math.min(s, p.lat)
        n = Math.max(n, p.lat)
        w = Math.min(w, p.lng)
        e = Math.max(e, p.lng)
      }
      fly({ bounds: [[s, w], [n, e]] })
    },
    [fly],
  )

  const handleSelect = useCallback((id: string) => {
    setSelectedId(id)
    // On phones the list sits under the map: bring the map back into view
    if (isNarrow()) window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  const handleRegion = useCallback(
    (code: string) => {
      setStateFilter(code)
      if (code === 'all') return
      const box = reference.manifest?.regions.find((r) => r.code === code)?.bbox
      const points: LatLng[] = VERIFIED_SITES.filter((s) => s.state === code)
      if (box) points.push({ lat: box[0], lng: box[1] }, { lat: box[2], lng: box[3] })
      fitTo(points)
    },
    [reference.manifest, fitTo],
  )

  const clearFilters = useCallback(() => {
    setSearch('')
    setMineralFilter('All')
    setStateFilter('all')
    setAccessFilter('all')
    setDifficultyFilter('all')
  }, [])

  const handleNearMe = useCallback(() => {
    locate({
      onSuccess: (pos) => {
        setSort('distance')
        setStateFilter('all')
        fly({ center: [pos.lat, pos.lng], zoom: 8 })
      },
      onError: showToast,
    })
  }, [locate, fly, showToast])

  const handleSurprise = useCallback(() => {
    const pool = applySiteFilters(VERIFIED_SITES, { ...filters, verifiedOnly: true })
    if (pool.length === 0) {
      showToast('No curated digs match your filters')
      return
    }
    const choices = pool.length > 1 ? pool.filter((s) => s.id !== selectedId) : pool
    setSelectedId(choices[Math.floor(Math.random() * choices.length)].id)
  }, [filters, selectedId, showToast])

  // "Show on map" from a mineral card: filter to it and frame the curated digs that have it
  const handleShowMineral = useCallback(
    (entry: MineralGuideEntry) => {
      const filter = guideFilterFor(entry)
      const next = { ...filters, search: filter ? '' : entry.name, mineralFilter: filter ?? 'All' }
      setMineralFilter(next.mineralFilter)
      setSearch(next.search)
      setGuide(null)
      const curated = applySiteFilters(VERIFIED_SITES, { ...next, verifiedOnly: true })
      if (curated.length > 0) fitTo(curated)
      if (isNarrow()) window.scrollTo({ top: 0, behavior: 'smooth' })
      const what = (filter ?? entry.name).toLowerCase()
      if (curated.length > 0) {
        showToast(`Showing ${what}: ${curated.length} curated dig${curated.length === 1 ? '' : 's'}${usgsEnabled ? ' plus USGS records' : ''}`)
      } else {
        showToast(usgsEnabled ? `Showing USGS records with ${what}` : `No curated digs list ${what}. Turn on USGS records to see more.`)
      }
    },
    [filters, fitTo, showToast, usgsEnabled],
  )

  const handleCopyCoords = useCallback(async () => {
    if (!selectedSite) return
    const ok = await copyText(`${selectedSite.lat.toFixed(5)}, ${selectedSite.lng.toFixed(5)}`)
    showToast(ok ? 'Coordinates copied' : 'Couldn’t access the clipboard')
  }, [selectedSite, showToast])

  const handleShare = useCallback(async () => {
    const url = window.location.href
    if (navigator.share && isNarrow() && selectedSite) {
      try {
        await navigator.share({ title: `${selectedSite.name} · Rock Hound`, url })
        return
      } catch {
        // Cancelled or unsupported: fall back to copying
      }
    }
    const ok = await copyText(url)
    showToast(ok ? 'Link copied' : 'Couldn’t access the clipboard')
  }, [selectedSite, showToast])

  const handleToggleSave = useCallback(() => {
    if (!selectedSite) return
    const adding = !trip.isSaved(selectedSite.id)
    trip.toggle(selectedSite)
    showToast(adding ? `Added to your trip (${trip.savedIds.length + 1})` : 'Removed from your trip')
  }, [selectedSite, trip, showToast])

  const handleCopyTrip = useCallback(async () => {
    const ok = await copyText(tripAsText(trip.savedSites))
    showToast(ok ? 'Trip copied to clipboard' : 'Couldn’t access the clipboard')
  }, [trip.savedSites, showToast])

  const handleDownloadGpx = useCallback(() => {
    downloadFile('rock-hound-trip.gpx', tripAsGpx(trip.savedSites), 'application/gpx+xml')
    showToast('GPX downloaded. Import it into your GPS or maps app.')
  }, [trip.savedSites, showToast])

  const loadingPct =
    usgsEnabled && reference.progress
      ? Math.round((reference.progress.done / Math.max(1, reference.progress.total)) * 100)
      : null

  // Everything that could contain the linked site has loaded (or failed)
  const dataSettled =
    !reference.loading &&
    (reference.manifest != null || reference.error != null || !(usgsEnabled || linkNeedsUsgs))

  const selectedDistance =
    selectedSite && position ? distanceMiles(position, selectedSite) : null

  return (
    <div className={`app${selectedSite ? ' has-selection' : ''}`}>
      <Sidebar
        sites={listed}
        total={total}
        curatedCount={curatedCount}
        listMode={listMode}
        verifiedCount={VERIFIED_SITES.length}
        referenceTotal={reference.manifest?.totalSites ?? 0}
        usgsEnabled={usgsEnabled}
        usgsProgress={reference.progress}
        usgsError={reference.error}
        selectedId={selectedId}
        search={search}
        mineralFilter={mineralFilter}
        stateFilter={stateFilter}
        accessFilter={accessFilter}
        difficultyFilter={difficultyFilter}
        sort={sort}
        savedCount={trip.savedIds.length}
        hasLocation={position !== null}
        mineralFilters={MINERAL_FILTERS}
        regions={regions}
        distanceMap={distanceMap}
        onSearchChange={setSearch}
        onMineralFilter={setMineralFilter}
        onStateFilter={handleRegion}
        onAccessFilter={setAccessFilter}
        onDifficultyFilter={setDifficultyFilter}
        onSortChange={setSort}
        onUsgsEnabled={setUsgsEnabled}
        onRetryUsgs={reference.retry}
        onClearFilters={clearFilters}
        onFitResults={() => fitTo(listed)}
        onOpenTrip={() => setTripOpen(true)}
        onOpenGuide={(id) => setGuide({ id })}
        onSelect={handleSelect}
      />
      <main className="main" aria-label="Map">
        {!online && (
          <div className="offline-pill" role="status">
            <span aria-hidden="true" />
            Offline: showing saved maps and data
          </div>
        )}
        <MapToolbar
          mapStyle={mapStyle}
          locating={locating}
          located={position !== null}
          onMapStyleChange={setMapStyle}
          onNearMe={handleNearMe}
          onSurprise={handleSurprise}
          onOpenGuide={() => setGuide({ id: null })}
          showLand={showLand}
          onToggleLand={() => {
            if (!showLand) showToast('Land ownership on. Click anywhere on the map to see who manages it.')
            setShowLand(!showLand)
          }}
        />
        <MapView
          sites={allSites}
          filters={filters}
          selectedId={selectedId}
          mapStyle={mapStyle}
          userPosition={position}
          flyTarget={flyTarget}
          loadingPct={loadingPct}
          showLand={showLand}
          showUsgs={usgsEnabled}
          onSelect={setSelectedId}
          onViewChange={setView}
        />
        <SitePanel
          site={selectedSite}
          distanceMi={selectedDistance}
          isSaved={selectedId ? trip.isSaved(selectedId) : false}
          onToggleSave={handleToggleSave}
          onClose={() => setSelectedId(null)}
          onCopyCoords={handleCopyCoords}
          onShare={handleShare}
          onOpenMineral={(id, label) => setGuide({ id, label })}
        />
      </main>
      <TripBar
        open={tripOpen}
        sites={trip.savedSites}
        onClose={() => setTripOpen(false)}
        onSelect={(id) => {
          handleSelect(id)
          setTripOpen(false)
        }}
        onRemove={trip.remove}
        onCopy={handleCopyTrip}
        onDownloadGpx={handleDownloadGpx}
        onShowOnMap={() => {
          fitTo(trip.savedSites)
          setTripOpen(false)
        }}
      />
      <MineralGuide
        state={guide}
        onNavigate={setGuide}
        onClose={() => setGuide(null)}
        onShowOnMap={handleShowMineral}
        nearby={guideNearby}
      />
      <div className="toast-region" aria-live="polite">
        {toast && <div className="toast">{toast}</div>}
      </div>
      {selectedId && !selectedSite && dataSettled && (
        <div className="toast-region" role="alert">
          <div className="toast">
            Couldn’t find that site.{' '}
            <button type="button" className="text-btn" onClick={() => setSelectedId(null)}>
              Dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
