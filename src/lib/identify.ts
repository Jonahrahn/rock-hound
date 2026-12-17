/**
 * "What did I find?" — narrows the field guide by color, luster and a scratch
 * test, using the words already in each guide entry. It suggests candidates;
 * it can't identify a specimen.
 */
import type { MineralGuideEntry } from '../data/mineral-guide'

export type ColorTag =
  | 'clear'
  | 'white'
  | 'gray'
  | 'black'
  | 'brown'
  | 'red'
  | 'orange'
  | 'yellow'
  | 'green'
  | 'blue'
  | 'purple'
  | 'pink'

export const COLORS: { tag: ColorTag; label: string; swatch: string }[] = [
  { tag: 'clear', label: 'Clear', swatch: 'linear-gradient(135deg, #f4f1ea 0 45%, #cfd8dc 50%, #f4f1ea 55%)' },
  { tag: 'white', label: 'White', swatch: '#f1ece2' },
  { tag: 'gray', label: 'Gray', swatch: '#9a978f' },
  { tag: 'black', label: 'Black', swatch: '#1d1b19' },
  { tag: 'brown', label: 'Brown', swatch: '#8a5a33' },
  { tag: 'red', label: 'Red', swatch: '#c0392b' },
  { tag: 'orange', label: 'Orange', swatch: '#e07b2e' },
  { tag: 'yellow', label: 'Yellow', swatch: '#e8c547' },
  { tag: 'green', label: 'Green', swatch: '#4f9d58' },
  { tag: 'blue', label: 'Blue', swatch: '#3f7fd0' },
  { tag: 'purple', label: 'Purple', swatch: '#8a5cc2' },
  { tag: 'pink', label: 'Pink', swatch: '#e59ab4' },
]

const COLOR_WORDS: Record<ColorTag, string[]> = {
  clear: ['colorless', 'clear', 'water-clear', 'transparent'],
  white: ['white', 'cream', 'milky', 'buff'],
  gray: ['gray', 'grey', 'silver', 'steel', 'lead', 'tin', 'smoky', 'gray-brown', 'gray-green'],
  black: ['black', 'blackish', 'blue-black'],
  brown: [
    'brown', 'tan', 'red-brown', 'orange-brown', 'gray-brown', 'yellow-brown', 'honey', 'sherry',
    'mahogany', 'rusty', 'bronze', 'buff',
  ],
  red: ['red', 'red-brown', 'pink-red', 'scarlet', 'brick', 'blood', 'raspberry', 'crimson'],
  orange: ['orange', 'orange-brown', 'peach', 'coppery', 'copper'],
  yellow: ['yellow', 'golden', 'gold', 'brass', 'brassy', 'canary', 'yellow-green', 'yellow-brown', 'honey'],
  green: [
    'green', 'blue-green', 'yellow-green', 'gray-green', 'emerald', 'olive', 'lime', 'pistachio', 'apple',
    'bottle', 'turquoise',
  ],
  blue: ['blue', 'blue-green', 'azure', 'sky', 'sapphire', 'turquoise', 'cyan', 'bluish', 'purple-blue', 'blue-black'],
  purple: ['purple', 'violet', 'lilac', 'plum', 'purple-blue', 'lavender'],
  pink: ['pink', 'rose', 'pink-red', 'peach', 'raspberry'],
}

export type LusterTag = 'metallic' | 'glassy' | 'waxy' | 'pearly' | 'dull'

export const LUSTERS: { tag: LusterTag; label: string; hint: string }[] = [
  { tag: 'metallic', label: 'Metallic', hint: 'Shines like metal' },
  { tag: 'glassy', label: 'Glassy', hint: 'Like glass, or brilliant' },
  { tag: 'waxy', label: 'Waxy or greasy', hint: 'Like a candle or soap' },
  { tag: 'pearly', label: 'Pearly or silky', hint: 'Soft sheen, fibers' },
  { tag: 'dull', label: 'Dull or earthy', hint: 'Like dry clay' },
]

const LUSTER_WORDS: Record<LusterTag, string[]> = {
  metallic: ['metallic', 'submetallic'],
  glassy: ['glassy', 'vitreous', 'adamantine', 'sub-adamantine', 'brilliant', 'sparkling', 'glittering'],
  waxy: ['waxy', 'greasy', 'resinous', 'pitchy'],
  pearly: ['pearly', 'silky'],
  dull: ['dull', 'earthy', 'porcelain-like'],
}

export type ScratchTag = 'fingernail' | 'coin' | 'knife' | 'glass' | 'quartz'

/** Mohs bands for each household scratch test */
export const SCRATCH_TESTS: { tag: ScratchTag; label: string; hint: string; band: [number, number] }[] = [
  { tag: 'fingernail', label: 'Fingernail scratches it', hint: 'Mohs 1–2.5', band: [1, 2.5] },
  { tag: 'coin', label: 'A coin scratches it', hint: 'Mohs 2.5–3.5', band: [2.5, 3.5] },
  { tag: 'knife', label: 'A steel knife scratches it', hint: 'Mohs 3.5–5.5', band: [3.5, 5.5] },
  { tag: 'glass', label: 'It scratches glass', hint: 'Mohs 5.5–7', band: [5.5, 7] },
  { tag: 'quartz', label: 'It scratches quartz', hint: 'Mohs 7+', band: [7, 10] },
]

export interface IdentifyAnswers {
  color: ColorTag | null
  luster: LusterTag | null
  scratch: ScratchTag | null
  /** Only minerals recorded at sites the map currently lists */
  nearbyOnly: boolean
}

export const NO_ANSWERS: IdentifyAnswers = { color: null, luster: null, scratch: null, nearbyOnly: false }

const words = (s: string) => s.toLowerCase().split(/[^a-z-]+/).filter(Boolean)

/** Color notes like "Varies" or "nearly any color" match every color */
const ANY_COLOR = /\b(any color|varies|multicolou?red)\b/i

export function colorTags(entry: MineralGuideEntry): Set<ColorTag> {
  if (ANY_COLOR.test(entry.colors)) return new Set(COLORS.map((c) => c.tag))
  const w = new Set(words(entry.colors))
  return new Set(COLORS.map((c) => c.tag).filter((t) => COLOR_WORDS[t].some((x) => w.has(x))))
}

export function lusterTags(entry: MineralGuideEntry): Set<LusterTag> | null {
  if (!entry.luster) return null
  const w = new Set(words(entry.luster))
  return new Set(LUSTERS.map((l) => l.tag).filter((t) => LUSTER_WORDS[t].some((x) => w.has(x))))
}

/** 'yes' / 'no', or 'unknown' when the guide has no data to judge by */
type Fit = 'yes' | 'no' | 'unknown'

function scratchFit(entry: MineralGuideEntry, tag: ScratchTag): Fit {
  if (!entry.hardness) return 'unknown'
  const [lo, hi] = SCRATCH_TESTS.find((t) => t.tag === tag)!.band
  const [min, max] = entry.hardness
  // A little slack: hardness tests in the field are rough
  return min <= hi + 0.25 && max >= lo - 0.25 ? 'yes' : 'no'
}

export interface Candidate {
  entry: MineralGuideEntry
  /** Every answer matched data in the guide (vs. some answers couldn't be checked) */
  sure: boolean
}

export function hasAnswers(a: IdentifyAnswers): boolean {
  return a.color != null || a.luster != null || a.scratch != null || a.nearbyOnly
}

/** Guide entries that fit the answers; sure matches first, otherwise in the given order */
export function findCandidates(
  entries: MineralGuideEntry[],
  answers: IdentifyAnswers,
  nearby: Set<string> | null,
): Candidate[] {
  const sure: Candidate[] = []
  const maybe: Candidate[] = []
  for (const entry of entries) {
    if (answers.nearbyOnly && nearby && !nearby.has(entry.id)) continue
    if (answers.color && !colorTags(entry).has(answers.color)) continue
    let unknown = false
    if (answers.luster) {
      const tags = lusterTags(entry)
      if (tags == null) unknown = true
      else if (!tags.has(answers.luster)) continue
    }
    if (answers.scratch) {
      const fit = scratchFit(entry, answers.scratch)
      if (fit === 'no') continue
      if (fit === 'unknown') unknown = true
    }
    ;(unknown ? maybe : sure).push({ entry, sure: !unknown })
  }
  return [...sure, ...maybe]
}
