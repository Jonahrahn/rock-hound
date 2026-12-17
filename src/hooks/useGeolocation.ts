import { useCallback, useState } from 'react'
import type { LatLng } from '../lib/geo'

interface LocateCallbacks {
  onSuccess?: (pos: LatLng) => void
  onError?: (message: string) => void
}

export function useGeolocation() {
  const [position, setPosition] = useState<LatLng | null>(null)
  const [loading, setLoading] = useState(false)

  const locate = useCallback(({ onSuccess, onError }: LocateCallbacks = {}) => {
    if (!navigator.geolocation) {
      onError?.('Location isn’t available in this browser.')
      return
    }
    setLoading(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude }
        setPosition(next)
        setLoading(false)
        onSuccess?.(next)
      },
      (err) => {
        setLoading(false)
        onError?.(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission denied.'
            : 'Couldn’t determine your location.',
        )
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 5 * 60_000 },
    )
  }, [])

  return { position, loading, locate }
}
