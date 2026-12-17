import type { AccessLevel } from '../types'
import { useLandStatus, type ClaimsState, type LandState } from '../hooks/useLandStatus'
import {
  CLAIM_RADIUS_M,
  CLAIMS_MAP_URL,
  LAND_KINDS,
  ROCKHOUNDING_RULES_URL,
  verdictLabel,
  type LandVerdict,
} from '../lib/land-status'
import { AlertIcon, CheckIcon, ExternalIcon, NoEntryIcon } from './icons'

interface Point {
  lat: number
  lng: number
  state: string
}

const VERDICT_ICON: Record<LandVerdict, typeof CheckIcon> = {
  ok: CheckIcon,
  check: AlertIcon,
  no: NoEntryIcon,
}

/** "Who manages this land?" section of the site card */
export function LandStatusSection({ site }: { site: Point & { access: AccessLevel } }) {
  const status = useLandStatus(site)
  if (status.land.status === 'unsupported') return null
  return (
    <div className="panel-section land-status">
      <h3 className="panel-section-head">
        Who manages this land?
        <small>BLM land records</small>
      </h3>
      <LandSummary {...status} access={site.access} />
      <p className="land-note">
        Boundaries are approximate and pins can sit a little off the collecting spot, so confirm on the ground.{' '}
        <a href={ROCKHOUNDING_RULES_URL} target="_blank" rel="noopener noreferrer">
          BLM rockhounding rules
        </a>
      </p>
    </div>
  )
}

/** Compact version for a spot clicked on the map */
export function LandPopupContent({ point }: { point: Point }) {
  const status = useLandStatus(point)
  return (
    <div className="land-popup">
      <span className="land-popup-kicker">Who manages this spot?</span>
      <LandSummary {...status} compact />
      <p className="land-note">BLM records cover the US only, and boundaries are approximate.</p>
    </div>
  )
}

function LandSummary({
  land,
  claims,
  access,
  compact,
}: {
  land: LandState
  claims: ClaimsState
  access?: AccessLevel
  compact?: boolean
}) {
  if (land.status === 'unsupported') return null
  if (land.status === 'loading') {
    return (
      <div className="land-card loading" role="status">
        <span className="land-swatch" aria-hidden="true" />
        <div>
          <strong>Checking land records…</strong>
        </div>
      </div>
    )
  }
  if (land.status === 'error') {
    return (
      <div className="land-card" role="status">
        <span className="land-swatch" aria-hidden="true" />
        <div>
          <strong>Couldn’t check land records</strong>
          <p>You may be offline, or BLM’s service is busy. It will try again when you’re back online.</p>
        </div>
      </div>
    )
  }

  const { kind, unit } = land.land
  const info = LAND_KINDS[kind]
  let verdict = info.verdict
  let advice = info.advice
  let mismatch: string | null = null
  if (kind === 'private' && (access === 'fee' || access === 'private')) {
    verdict = access === 'fee' ? 'ok' : 'check'
    advice =
      access === 'fee'
        ? 'Fits a fee dig: collect under the operator’s rules and hours.'
        : 'Private land: go only with the owner’s permission or on an organized trip.'
  } else if (access === 'public' && (kind === 'private' || info.verdict === 'no')) {
    mismatch =
      kind === 'private'
        ? 'This site is listed as public land, but the records show private or unmapped land at the pin. Check where the public land starts before you dig.'
        : `This site is listed as public land, but the pin falls on ${info.label.toLowerCase()} land, where collecting isn’t allowed. Check exactly where you’re digging.`
  }
  const Icon = VERDICT_ICON[verdict]

  return (
    <>
      <div className={`land-card verdict-${verdict}`}>
        <span
          className={`land-swatch${kind === 'private' ? ' empty' : ''}`}
          style={{ background: kind === 'private' ? undefined : info.color }}
          aria-hidden="true"
        />
        <div>
          <strong>{info.label}</strong>
          {unit && <span className="land-unit">{unit}</span>}
          <span className={`land-verdict verdict-${verdict}`}>
            <Icon size={13} />
            {verdictLabel(verdict)}
          </span>
          {!compact && <p>{advice}</p>}
        </div>
      </div>
      {mismatch && <p className="land-mismatch">{mismatch}</p>}
      <ClaimsLine claims={claims} />
    </>
  )
}

function ClaimsLine({ claims }: { claims: ClaimsState }) {
  if (claims.status === 'skipped') return null
  const link = (
    <a href={CLAIMS_MAP_URL} target="_blank" rel="noopener noreferrer">
      BLM claims map <ExternalIcon size={11} />
    </a>
  )
  if (claims.status === 'loading') {
    return <p className="land-claims loading">Checking for mining claims within {CLAIM_RADIUS_M} m…</p>
  }
  if (claims.status === 'error') {
    return <p className="land-claims">Couldn’t check for mining claims. See the {link}.</p>
  }
  if (claims.count === 0) {
    return <p className="land-claims none">No active mining claims recorded within {CLAIM_RADIUS_M} m.</p>
  }
  return (
    <p className="land-claims some">
      <strong>
        {claims.count} active mining claim{claims.count === 1 ? '' : 's'} within {CLAIM_RADIUS_M} m.
      </strong>{' '}
      Collecting on a claim needs the claim holder’s permission. See the {link}.
    </p>
  )
}
