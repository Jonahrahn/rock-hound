/** Hex fill colour per mineral keyword (first match wins) */
const MINERAL_COLORS: [string, string][] = [
  ['diamond', '#e8e4dc'],
  ['amethyst', '#9b7bb8'],
  ['rose quartz', '#e8b8c8'],
  ['quartz', '#9bb8d4'],
  ['agate', '#c47b5a'],
  ['geode', '#a8927a'],
  ['opal', '#7ec8b8'],
  ['garnet', '#8b2942'],
  ['topaz', '#d4a574'],
  ['aquamarine', '#6ba3a8'],
  ['emerald', '#4a8f5c'],
  ['beryl', '#6b9e7a'],
  ['tourmaline', '#4a7c59'],
  ['fluorite', '#7b68c4'],
  ['obsidian', '#2d2d2d'],
  ['turquoise', '#3a9e9e'],
  ['jade', '#5c7a52'],
  ['peridot', '#8faa5c'],
  ['azurite', '#4a6fa5'],
  ['malachite', '#3d8b5a'],
  ['copper', '#b87333'],
  ['petrified', '#8b6914'],
  ['fossil', '#9a8b7a'],
  ['selenite', '#d4cfc4'],
  ['staurolite', '#6b5344'],
  ['jasper', '#a0522d'],
  ['flint', '#5c5c5c'],
  ['ruby', '#c41e3a'],
  ['sapphire', '#2e5090'],
  ['pyrite', '#d4af37'],
  ['gold', '#ffd700'],
  ['silver', '#b8bcc4'],
  ['labradorite', '#6a8fa8'],
  ['zeolite', '#8fbc8f'],
  ['celestite', '#a8c8e8'],
]

const DEFAULT_COLOR = '#b8860b'

export function colorForSite(minerals: string[]): string {
  const haystack = minerals.join(' ').toLowerCase()
  for (const [key, color] of MINERAL_COLORS) {
    if (haystack.includes(key)) return color
  }
  return DEFAULT_COLOR
}
