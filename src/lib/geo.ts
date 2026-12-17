export interface LatLng {
  lat: number
  lng: number
}

/** Great-circle distance in miles */
export function distanceMiles(a: LatLng, b: LatLng): number {
  const R = 3958.8
  const dLat = ((b.lat - a.lat) * Math.PI) / 180
  const dLng = ((b.lng - a.lng) * Math.PI) / 180
  const lat1 = (a.lat * Math.PI) / 180
  const lat2 = (b.lat * Math.PI) / 180
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}

export function formatDistance(miles: number): string {
  if (miles < 1) return `${Math.round(miles * 5280)} ft`
  if (miles < 100) return `${miles.toFixed(1)} mi`
  return `${Math.round(miles)} mi`
}
