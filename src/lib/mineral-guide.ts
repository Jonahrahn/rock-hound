import { MINERAL_FILTERS, VERIFIED_SITES } from '../data/index'
import { MINERAL_GUIDE, type MineralGuideEntry } from '../data/mineral-guide'
import { MINERAL_PHOTOS, type MineralPhoto } from '../data/mineral-photos'

export type { MineralGuideEntry, MineralPhoto }

const norm = (name: string) => name.trim().toLowerCase()

const byName = new Map<string, MineralGuideEntry>()
const byId = new Map<string, MineralGuideEntry>()
for (const entry of MINERAL_GUIDE) {
  byId.set(entry.id, entry)
  for (const name of [entry.name, ...(entry.aliases ?? [])]) byName.set(norm(name), entry)
}

/** The guide card for a mineral name as written in a site list, if there is one */
export function guideEntryFor(name: string): MineralGuideEntry | undefined {
  return byName.get(norm(name))
}

export function guideEntryById(id: string): MineralGuideEntry | undefined {
  return byId.get(id)
}

export function guidePhoto(entry: MineralGuideEntry): MineralPhoto | undefined {
  return MINERAL_PHOTOS[entry.id]
}

/** The map's mineral filter this entry maps to, if any */
export function guideFilterFor(entry: MineralGuideEntry): string | undefined {
  if (entry.filter) return entry.filter
  return MINERAL_FILTERS.find((f) => norm(f) === norm(entry.name))
}

let curatedCounts: Map<string, number> | null = null

/** How many curated digs list this entry (under any of its names) */
export function curatedCountFor(entry: MineralGuideEntry): number {
  if (!curatedCounts) {
    curatedCounts = new Map()
    for (const site of VERIFIED_SITES) {
      const seen = new Set<string>()
      for (const m of site.minerals) {
        const id = guideEntryFor(m)?.id
        if (id && !seen.has(id)) {
          seen.add(id)
          curatedCounts.set(id, (curatedCounts.get(id) ?? 0) + 1)
        }
      }
    }
  }
  return curatedCounts.get(entry.id) ?? 0
}

/** Entries ordered for browsing: most-listed first, then A–Z */
export function guideEntriesForBrowsing(): MineralGuideEntry[] {
  return [...MINERAL_GUIDE].sort(
    (a, b) => curatedCountFor(b) - curatedCountFor(a) || a.name.localeCompare(b.name),
  )
}

// ── Wikimedia Commons image URLs ──────────────────────────────────────

const COMMONS = 'https://upload.wikimedia.org/wikipedia/commons/'
/** Widths Wikimedia pre-renders; other sizes are slower and may be refused */
const STANDARD_WIDTHS = [120, 250, 330, 500, 960, 1280]

export function photoUrl(photo: MineralPhoto, width: number): string {
  if (width >= photo.w) return COMMONS + photo.path
  const file = photo.path.slice(photo.path.lastIndexOf('/') + 1)
  return `${COMMONS}thumb/${photo.path}/${width}px-${file}`
}

/** A srcset of standard widths up to `max`, plus the original if it is smaller */
export function photoSrcSet(photo: MineralPhoto, min: number, max: number): string {
  const widths = STANDARD_WIDTHS.filter((w) => w >= min && w <= max && w < photo.w)
  const entries = widths.map((w) => `${photoUrl(photo, w)} ${w}w`)
  if (photo.w <= max) entries.push(`${COMMONS}${photo.path} ${photo.w}w`)
  return entries.join(', ')
}

/** The guide card's large photo: its srcset range and sizes, shared with offline prep */
export const HERO_SIZES = '(max-width: 640px) 100vw, 600px'
export function heroSrcSet(photo: MineralPhoto): string {
  return photoSrcSet(photo, 500, 1280)
}

/** The image's Commons description page (author, source and full licence) */
export function photoPageUrl(photo: MineralPhoto): string {
  const file = photo.path.slice(photo.path.lastIndexOf('/') + 1)
  return `https://commons.wikimedia.org/wiki/File:${file}`
}

/** The Creative Commons deed for a short licence name, when there is one */
export function licenseUrl(license: string): string | null {
  if (/^cc0/i.test(license)) return 'https://creativecommons.org/publicdomain/zero/1.0/'
  const m = /^cc[ -](by(?:-sa)?)[ -](\d\.\d)/i.exec(license)
  return m ? `https://creativecommons.org/licenses/${m[1].toLowerCase()}/${m[2]}/` : null
}

// ── Plain-language hardness ───────────────────────────────────────────

export function formatHardness([min, max]: [number, number]): string {
  return min === max ? `${min}` : `${min}–${max}`
}

/** What everyday object a mineral of this hardness compares to */
export function hardnessHint(entry: MineralGuideEntry): string | null {
  if (entry.hardnessNote) return entry.hardnessNote
  if (!entry.hardness) return null
  const [min, max] = entry.hardness
  if (max <= 2.5) return 'A fingernail scratches it'
  if (max <= 3.5) return 'A copper coin scratches it'
  if (max < 5.5) return 'A steel knife scratches it'
  if (min >= 9) return 'Scratches almost anything'
  if (min >= 7) return 'Scratches glass and steel'
  return 'About as hard as glass'
}
