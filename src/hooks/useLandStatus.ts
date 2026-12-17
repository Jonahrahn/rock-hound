import { useEffect, useState } from 'react'
import {
  claimsPossibleOn,
  countActiveClaims,
  landDataCovers,
  lookupLand,
  type LandResult,
} from '../lib/land-status'

export type LandState =
  | { status: 'unsupported' }
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'done'; land: LandResult }

export type ClaimsState =
  | { status: 'skipped' }
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'done'; count: number }

interface Point {
  lat: number
  lng: number
  state: string
}

/** Looks up who manages the land at a point, then counts mining claims nearby */
export function useLandStatus(point: Point | null): { land: LandState; claims: ClaimsState } {
  const pointKey = point ? `${point.lat},${point.lng}` : null
  const supported = point ? landDataCovers(point.state) : false
  // Results are stored with the point they belong to, so a stale answer never shows
  const [landResult, setLandResult] = useState<{ key: string; state: LandState } | null>(null)
  const [claimResult, setClaimResult] = useState<{ key: string; state: ClaimsState } | null>(null)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    if (!point || !pointKey || !supported) return
    let live = true
    lookupLand(point.lat, point.lng).then(
      (land) => {
        if (!live) return
        setLandResult({ key: pointKey, state: { status: 'done', land } })
        if (!claimsPossibleOn(land.kind)) {
          setClaimResult({ key: pointKey, state: { status: 'skipped' } })
          return
        }
        countActiveClaims(point.lat, point.lng).then(
          (count) => live && setClaimResult({ key: pointKey, state: { status: 'done', count } }),
          () => live && setClaimResult({ key: pointKey, state: { status: 'error' } }),
        )
      },
      () => {
        if (!live) return
        setLandResult({ key: pointKey, state: { status: 'error' } })
        setClaimResult({ key: pointKey, state: { status: 'skipped' } })
      },
    )
    return () => {
      live = false
    }
    // point fields are captured through pointKey
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pointKey, supported, retry])

  // Try again when the connection comes back
  useEffect(() => {
    const onOnline = () => setRetry((n) => n + 1)
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [])

  if (!point) return { land: { status: 'unsupported' }, claims: { status: 'skipped' } }
  if (!supported) return { land: { status: 'unsupported' }, claims: { status: 'skipped' } }
  const land: LandState = landResult?.key === pointKey ? landResult.state : { status: 'loading' }
  const claims: ClaimsState =
    claimResult?.key === pointKey
      ? claimResult.state
      : land.status === 'done'
        ? { status: 'loading' }
        : { status: 'skipped' }
  return { land, claims }
}
