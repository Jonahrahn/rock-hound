import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import {
  curatedCountFor,
  formatHardness,
  guideEntriesForBrowsing,
  guideEntryById,
  guidePhoto,
  hardnessHint,
  licenseUrl,
  photoPageUrl,
  photoSrcSet,
  photoUrl,
  type MineralGuideEntry,
  type MineralPhoto,
} from '../lib/mineral-guide'
import type { GuideKind } from '../data/mineral-guide'
import { ArrowLeftIcon, CloseIcon, PinIcon, SearchIcon } from './icons'
import { MineralPixel } from './MineralPixel'

export interface GuideState {
  /** null shows the browsable list */
  id: string | null
  /** The name as written where it was clicked, e.g. "Lead" for galena */
  label?: string
  /** Opened from the list, so "back" returns there */
  fromList?: boolean
  /** List tile to scroll to and focus when returning from a card */
  focusId?: string
}

interface MineralGuideProps {
  state: GuideState | null
  onNavigate: (state: GuideState) => void
  onClose: () => void
  onShowOnMap: (entry: MineralGuideEntry) => void
}

const KIND_GROUPS: { label: string; kinds: GuideKind[] | null }[] = [
  { label: 'All', kinds: null },
  { label: 'Gems', kinds: ['Gem variety'] },
  { label: 'Minerals', kinds: ['Mineral', 'Mineral group', 'Mineraloid'] },
  { label: 'Ores & metals', kinds: ['Native metal'] },
  { label: 'Rocks & fossils', kinds: ['Rock', 'Fossil', 'Meteorite'] },
]

/** Ore minerals sit under "Ores & metals" as well as "Minerals" */
const ORE_IDS = new Set([
  'pyrite', 'marcasite', 'chalcopyrite', 'bornite', 'chalcocite', 'tetrahedrite', 'galena', 'sphalerite',
  'arsenopyrite', 'molybdenite', 'stibnite', 'cinnabar', 'hematite', 'magnetite', 'limonite', 'cassiterite',
  'uraninite', 'carnotite', 'scheelite', 'cuprite', 'smithsonite', 'siderite', 'franklinite', 'zincite',
])

function inGroup(entry: MineralGuideEntry, group: (typeof KIND_GROUPS)[number]): boolean {
  if (!group.kinds) return true
  if (group.label === 'Ores & metals') return group.kinds.includes(entry.kind) || ORE_IDS.has(entry.id)
  return group.kinds.includes(entry.kind)
}

function kindLine(entry: MineralGuideEntry): string {
  return entry.family ? `${entry.kind} · ${entry.family} family` : entry.kind
}

export function MineralGuide({ state, onNavigate, onClose, onShowOnMap }: MineralGuideProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const open = state !== null

  useEffect(() => {
    const el = dialog.current
    if (!el) return
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])

  const entry = state?.id ? guideEntryById(state.id) : undefined

  return (
    <dialog
      ref={dialog}
      className="guide-dialog"
      aria-labelledby="guide-title"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onKeyDown={(e) => {
        // Handle Escape here so the app's own Escape (closing the site card) doesn't also fire
        if (e.key !== 'Escape') return
        e.preventDefault()
        e.stopPropagation()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      {state && (
        <div className="guide-sheet">
          <GuideList
            hidden={entry !== undefined}
            focusId={state.id === null ? state.focusId : undefined}
            onOpen={(id) => onNavigate({ id, fromList: true })}
            onClose={onClose}
          />
          {entry && (
            <GuideDetail
              key={entry.id}
              entry={entry}
              label={state.label}
              fromList={state.fromList ?? false}
              onBack={() => onNavigate({ id: null, focusId: entry.id })}
              onClose={onClose}
              onShowOnMap={() => onShowOnMap(entry)}
            />
          )}
        </div>
      )}
    </dialog>
  )
}

// ── Browse list ──────────────────────────────────────────────────────

interface GuideListProps {
  hidden: boolean
  /** Entry to bring back into view and focus after returning from its card */
  focusId?: string
  onOpen: (id: string) => void
  onClose: () => void
}

function GuideList({ hidden, focusId, onOpen, onClose }: GuideListProps) {
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState(KIND_GROUPS[0])
  const scroller = useRef<HTMLDivElement>(null)
  const scrollTop = useRef(0)
  const all = useMemo(() => guideEntriesForBrowsing(), [])
  const toTop = () => scroller.current?.scrollTo({ top: 0 })

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return all.filter(
      (e) =>
        inGroup(e, group) &&
        (!q ||
          e.name.toLowerCase().includes(q) ||
          e.family?.toLowerCase().includes(q) ||
          e.aliases?.some((a) => a.includes(q)) ||
          e.colors.toLowerCase().includes(q)),
    )
  }, [all, query, group])

  // Coming back from a card: restore the scroll position and focus the tile
  useLayoutEffect(() => {
    if (hidden || !scroller.current) return
    scroller.current.scrollTop = scrollTop.current
    if (focusId) scroller.current.querySelector<HTMLElement>(`[data-entry="${focusId}"]`)?.focus({ preventScroll: true })
  }, [hidden, focusId])

  return (
    <div className="guide-list" hidden={hidden} ref={scroller}>
      <header className="guide-list-head">
        <div className="guide-list-title">
          <span className="guide-eyebrow">Field guide</span>
          <h2 id={hidden ? undefined : 'guide-title'}>Minerals &amp; rocks</h2>
          <p>{all.length} minerals, gems, rocks and fossils you can find on the map.</p>
        </div>
        <button type="button" className="guide-close" onClick={onClose} aria-label="Close guide">
          <CloseIcon size={18} />
        </button>
        <div className="search-field guide-search">
          <SearchIcon size={16} />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              toTop()
            }}
            placeholder="Find a mineral, color or family…"
            aria-label="Find a mineral"
          />
        </div>
        <div className="guide-groups" role="group" aria-label="Show">
          {KIND_GROUPS.map((g) => (
            <button
              key={g.label}
              type="button"
              className={`chip${g === group ? ' active' : ''}`}
              aria-pressed={g === group}
              onClick={() => {
                setGroup(g)
                toTop()
              }}
            >
              {g.label}
            </button>
          ))}
        </div>
      </header>

      {shown.length === 0 ? (
        <p className="guide-empty">Nothing matches “{query}”.</p>
      ) : (
        <ul className="guide-grid">
          {shown.map((e) => {
            const photo = guidePhoto(e)
            const count = curatedCountFor(e)
            return (
              <li key={e.id}>
                <button
                  type="button"
                  className="guide-tile"
                  data-entry={e.id}
                  onClick={() => {
                    scrollTop.current = scroller.current?.scrollTop ?? 0
                    onOpen(e.id)
                  }}
                >
                  <span className="guide-tile-img">
                    {photo ? (
                      <img
                        src={photoUrl(photo, 330)}
                        srcSet={photoSrcSet(photo, 250, 500)}
                        sizes="(max-width: 600px) 45vw, 180px"
                        alt=""
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <MineralPixel mineral={e.name} size={48} />
                    )}
                  </span>
                  <span className="guide-tile-text">
                    <strong>{e.name}</strong>
                    <small>{count > 0 ? `${count} curated dig${count === 1 ? '' : 's'}` : e.kind}</small>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

// ── Detail card ──────────────────────────────────────────────────────

interface GuideDetailProps {
  entry: MineralGuideEntry
  label?: string
  fromList: boolean
  onBack: () => void
  onClose: () => void
  onShowOnMap: () => void
}

function GuideDetail({ entry, label, fromList, onBack, onClose, onShowOnMap }: GuideDetailProps) {
  const photo = guidePhoto(entry)
  const count = curatedCountFor(entry)
  const hint = hardnessHint(entry)
  const firstButton = useRef<HTMLButtonElement>(null)
  const listedAs = label && label.trim().toLowerCase() !== entry.name.toLowerCase() ? label : null

  useEffect(() => {
    firstButton.current?.focus({ preventScroll: true })
  }, [])

  const facts: [string, string | undefined, boolean?][] = [
    ['Formula', entry.formula, (entry.formula?.length ?? 0) > 22],
    ['Crystal system', entry.system],
    ['Luster', entry.luster],
    ['Colors', entry.colors, true],
  ]

  return (
    <article className="guide-detail">
      {/* Pinned over the photo, and stays put while the card scrolls */}
      <div className="guide-hero-bar">
        {fromList ? (
          <button ref={firstButton} type="button" className="guide-close" onClick={onBack} aria-label="Back to all minerals">
            <ArrowLeftIcon size={18} />
          </button>
        ) : (
          <span />
        )}
        <button
          ref={fromList ? undefined : firstButton}
          type="button"
          className="guide-close"
          onClick={onClose}
          aria-label="Close"
        >
          <CloseIcon size={18} />
        </button>
      </div>
      <GuideHero photo={photo} entry={entry} />

      <div className="guide-body">
        <header className="guide-title">
          <span className="guide-eyebrow">{kindLine(entry)}</span>
          <h2 id="guide-title">{entry.name}</h2>
          {listedAs && <p className="guide-listed">Listed as “{listedAs}”</p>}
        </header>

        <p className="guide-about">{entry.about}</p>

        {entry.hardness && (
          <div className="guide-hardness">
            <div className="guide-hardness-head">
              <span>
                Mohs hardness <strong>{formatHardness(entry.hardness)}</strong>
              </span>
              {hint && <small>{hint}</small>}
            </div>
            <div
              className="mohs"
              role="img"
              aria-label={`Hardness ${formatHardness(entry.hardness)} on the Mohs scale of 1 to 10`}
              style={
                {
                  '--min': entry.hardness[0],
                  '--max': entry.hardness[1],
                } as CSSProperties
              }
            >
              <span className="mohs-fill" />
              <span className="mohs-range" />
            </div>
            <div className="mohs-scale" aria-hidden="true">
              <span>1 Talc</span>
              <span>5.5 Glass</span>
              <span>10 Diamond</span>
            </div>
          </div>
        )}

        <dl className="guide-facts">
          {facts.map(([term, value, wide]) =>
            value ? (
              <div key={term} className={wide ? 'wide' : undefined}>
                <dt>{term}</dt>
                <dd>{value}</dd>
              </div>
            ) : null,
          )}
        </dl>

        <div className="guide-spot">
          <h3>How to spot it</h3>
          <p>{entry.spot}</p>
        </div>

        <div className="guide-actions">
          <button type="button" className="action-primary" onClick={onShowOnMap}>
            <PinIcon size={16} />
            Show on map
          </button>
          <span>
            {count > 0
              ? `Listed at ${count} curated dig${count === 1 ? '' : 's'}`
              : 'Filters the USGS records'}
          </span>
        </div>

        {photo && <PhotoCredit photo={photo} />}

        {!fromList && (
          <button type="button" className="text-btn guide-browse-link" onClick={onBack}>
            Browse all minerals →
          </button>
        )}
      </div>
    </article>
  )
}

function GuideHero({ photo, entry }: { photo?: MineralPhoto; entry: MineralGuideEntry }) {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'failed'>(photo ? 'loading' : 'failed')
  // Small or tall photos are shown whole over a blurred copy rather than cropped
  const contain = photo ? photo.w < 900 || photo.h > photo.w * 1.05 : false

  return (
    <div className={`guide-hero ${status}${contain ? ' contain' : ''}`}>
      {photo && status !== 'failed' && (
        <>
          {contain && (
            <img className="guide-hero-backdrop" src={photoUrl(photo, 120)} alt="" aria-hidden="true" referrerPolicy="no-referrer" />
          )}
          <img
            className="guide-hero-img"
            src={photoUrl(photo, 960)}
            srcSet={photoSrcSet(photo, 500, 1280)}
            sizes="(max-width: 640px) 100vw, 600px"
            alt={`${entry.name} specimen`}
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={() => setStatus('loaded')}
            onError={() => setStatus('failed')}
          />
        </>
      )}
      {status === 'failed' && (
        <div className="guide-hero-fallback">
          <MineralPixel mineral={entry.name} size={96} />
        </div>
      )}
    </div>
  )
}

function PhotoCredit({ photo }: { photo: MineralPhoto }) {
  const deed = licenseUrl(photo.license)
  return (
    <p className="guide-credit">
      Photo:{' '}
      <a href={photoPageUrl(photo)} target="_blank" rel="noopener noreferrer">
        {photo.credit}
      </a>
      {' · '}
      {deed ? (
        <a href={deed} target="_blank" rel="noopener noreferrer">
          {photo.license}
        </a>
      ) : (
        photo.license
      )}
      {' · Wikimedia Commons'}
    </p>
  )
}
