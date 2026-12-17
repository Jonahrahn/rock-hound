import type { HoundingSite } from '../types'
import { regionName } from '../data/regions'
import { mrdsRecordUrl } from './mrds'

export function googleMapsUrl(site: Pick<HoundingSite, 'lat' | 'lng'>): string {
  return `https://www.google.com/maps/search/?api=1&query=${site.lat},${site.lng}`
}

export function tripAsText(sites: HoundingSite[]): string {
  const lines = sites.map(
    (s, i) =>
      `${i + 1}. ${s.name} (${s.region ? `${s.region}, ` : ''}${s.state})\n` +
      `   ${s.minerals.slice(0, 4).join(', ')}\n` +
      `   ${s.lat}, ${s.lng} — ${googleMapsUrl(s)}`,
  )
  return `Rock Hound trip — ${sites.length} ${sites.length === 1 ? 'site' : 'sites'}\n\n${lines.join('\n\n')}\n`
}

function xml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** GPX 1.1 waypoints — imports into Gaia GPS, onX, CalTopo, Garmin, etc. */
export function tripAsGpx(sites: HoundingSite[]): string {
  const wpts = sites
    .map((s) => {
      const desc = [
        s.minerals.join(', '),
        s.region ? `${s.region}, ${regionName(s.state)}` : regionName(s.state),
        s.regulations,
      ].join('\n')
      const recordUrl = mrdsRecordUrl(s)
      return (
        `  <wpt lat="${s.lat}" lon="${s.lng}">\n` +
        `    <name>${xml(s.name)}</name>\n` +
        `    <desc>${xml(desc)}</desc>\n` +
        (recordUrl ? `    <link href="${xml(recordUrl)}"><text>USGS record</text></link>\n` : '') +
        `    <sym>Flag, Blue</sym>\n` +
        `  </wpt>`
      )
    })
    .join('\n')
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<gpx version="1.1" creator="Rock Hound" xmlns="http://www.topografix.com/GPX/1/1">\n` +
    `  <metadata><name>Rock Hound trip</name><time>${new Date().toISOString()}</time></metadata>\n` +
    `${wpts}\n</gpx>\n`
  )
}

export function downloadFile(filename: string, contents: string, type: string): void {
  const url = URL.createObjectURL(new Blob([contents], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
