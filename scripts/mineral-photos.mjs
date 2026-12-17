#!/usr/bin/env node
/**
 * Regenerates src/data/mineral-photos.ts: one freely licensed Wikimedia
 * Commons photo per mineral-guide entry, with the credit and licence the
 * guide card shows under the picture.
 *
 *   npm run mineral-photos
 *
 * Each source is either a Wikipedia article (its lead image is used) or an
 * explicit Commons file, for articles whose lead image is a diagram, a
 * landscape or simply not the prettiest specimen.
 */
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const OUT = fileURLToPath(new URL('../src/data/mineral-photos.ts', import.meta.url))
const UA = 'rock-hound-mineral-photos/1.0 (open-source rockhounding map)'

/** Guide entry id → Wikipedia article title, or { file } for a chosen Commons file */
export const SOURCES = {
  quartz: 'Quartz',
  amethyst: 'Amethyst',
  citrine: 'Citrine (quartz)',
  'smoky-quartz': 'Smoky quartz',
  'rose-quartz': 'Rose quartz',
  'herkimer-diamond': { file: "Quartz (\"Herkimer Diamond\") (near Herkimer, New York State, USA) 5.jpg" },
  chalcedony: { file: "Chalcedony (Mojave Desert, California, USA) (33805717793).jpg" },
  agate: 'Agate',
  'lake-superior-agate': 'Lake Superior agate',
  carnelian: { file: "Carnelian ring stone MET DP141779.jpg" },
  jasper: 'Jasper',
  flint: 'Flint',
  mozarkite: 'Mozarkite',
  geode: { file: "Amethyst-geode 020 7765.jpg" },
  thunderegg: 'Thunderegg',
  'petrified-wood': 'Petrified wood',
  opal: 'Opal',
  fossil: { file: "Ammonite section.JPG" },
  'fossil-coral': { file: "Hexagonaria percarinata close view.JPG" },
  'petoskey-stone': 'Petoskey stone',
  garnet: { file: "Almandin.jpg" },
  'star-garnet': { file: "Star of idaho.JPG" },
  topaz: 'Topaz',
  bixbyite: 'Bixbyite',
  beryl: 'Beryl',
  aquamarine: 'Aquamarine (gem)',
  emerald: 'Emerald',
  morganite: 'Morganite',
  'red-beryl': 'Red beryl',
  tourmaline: 'Tourmaline',
  kunzite: { file: "Spodumene-gem7-78a.jpg" },
  hiddenite: 'Hiddenite',
  peridot: 'Peridot',
  jade: 'Jade',
  actinolite: 'Actinolite',
  feldspar: { file: "OrthoclaseBresil.jpg" },
  amazonite: 'Amazonite',
  labradorite: 'Labradorite',
  sunstone: { file: "Sunstone (Tertiary; Spectrum Mine, Oregon, USA) 10.jpg" },
  mica: 'Mica',
  lepidolite: 'Lepidolite',
  kyanite: 'Kyanite',
  sillimanite: 'Sillimanite',
  staurolite: 'Staurolite',
  epidote: 'Epidote',
  prehnite: 'Prehnite',
  datolite: 'Datolite',
  zeolite: { file: "Stilbite NHMLA.png" },
  thomsonite: 'Thomsonite',
  apophyllite: 'Apophyllite',
  chlorastrolite: 'Chlorastrolite',
  benitoite: 'Benitoite',
  neptunite: 'Neptunite',
  joaquinite: 'Joaquinite',
  vesuvianite: 'Vesuvianite',
  diopside: 'Diopside',
  pyroxene: 'Pyroxene',
  wollastonite: { file: "Wollastonit-nezdice.jpg" },
  rhodonite: 'Rhodonite',
  titanite: 'Titanite',
  willemite: 'Willemite',
  zincite: 'Zincite',
  franklinite: 'Franklinite',
  serpentine: 'Serpentine subgroup',
  leucite: 'Leucite',
  perovskite: 'Perovskite',
  brookite: 'Brookite',
  anatase: 'Anatase',
  rutile: 'Rutile',
  apatite: 'Apatite',
  lazulite: 'Lazulite',
  pyrophyllite: 'Pyrophyllite',
  corundum: 'Corundum',
  ruby: 'Ruby',
  sapphire: 'Sapphire',
  diamond: { file: "Diamond-diamond macle1.jpg" },
  turquoise: { file: "Raw turquoise from Arizona 2.jpg" },
  variscite: 'Variscite',
  chalcosiderite: 'Chalcosiderite',
  azurite: 'Azurite',
  malachite: 'Malachite',
  chrysocolla: 'Chrysocolla',
  cuprite: { file: "Cuprite.jpg" },
  copper: 'Native copper',
  silver: 'Native silver',
  gold: 'Gold',
  pyrite: 'Pyrite',
  marcasite: 'Marcasite',
  galena: 'Galena',
  sphalerite: 'Sphalerite',
  arsenopyrite: 'Arsenopyrite',
  hematite: 'Hematite',
  magnetite: 'Magnetite',
  barite: 'Baryte',
  'barite-rose': 'Rose rock',
  celestite: 'Celestine (mineral)',
  fluorite: 'Fluorite',
  calcite: { file: "Calcite-67881.jpg" },
  dolomite: 'Dolomite (mineral)',
  magnesite: 'Magnesite',
  selenite: 'Selenite (mineral)',
  obsidian: 'Obsidian',
  'apache-tears': 'Apache tears',
  perlite: 'Perlite',
  basalt: 'Basalt',
  rhyolite: 'Rhyolite',
  granite: 'Granite',
  sandstone: 'Sandstone',
  meteorite: { file: "Meteorite fragment from the Cañon Diablo Meteorite.jpg" },
  chalcopyrite: 'Chalcopyrite',
  bornite: 'Bornite',
  chalcocite: 'Chalcocite',
  tetrahedrite: 'Tetrahedrite',
  molybdenite: 'Molybdenite',
  stibnite: 'Stibnite',
  cinnabar: 'Cinnabar',
  scheelite: 'Scheelite',
  smithsonite: 'Smithsonite',
  cassiterite: 'Cassiterite',
  zircon: 'Zircon',
  limonite: { file: "Limonite pseudomorph after pyrite 01.jpg" },
  siderite: 'Siderite',
  uraninite: 'Uraninite',
  carnotite: 'Carnotite',
}

const FREE = /^(cc0|cc[ -]by|public domain|pd|gfdl|attribution|no restrictions)/i

async function api(host, params) {
  const url = `https://${host}/w/api.php?${new URLSearchParams({ format: 'json', formatversion: '2', ...params })}`
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } })
    if (res.ok) return res.json()
    if (attempt >= 4) throw new Error(`${res.status} ${res.statusText} for ${url}`)
    await new Promise((r) => setTimeout(r, 1500 * attempt))
  }
}

function chunks(list, size) {
  const out = []
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size))
  return out
}

/** Plain text from a Commons extmetadata HTML value */
function plain(html = '') {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

async function leadImages(titles) {
  const found = new Map()
  for (const batch of chunks(titles, 50)) {
    const data = await api('en.wikipedia.org', {
      action: 'query',
      prop: 'pageimages',
      piprop: 'name',
      redirects: '1',
      titles: batch.join('|'),
    })
    const alias = new Map()
    for (const n of data.query.normalized ?? []) alias.set(n.to, n.from)
    for (const r of data.query.redirects ?? []) alias.set(r.to, alias.get(r.from) ?? r.from)
    for (const page of data.query.pages) {
      if (!page.pageimage) continue
      found.set(alias.get(page.title) ?? page.title, page.pageimage)
    }
  }
  return found
}

async function fileInfo(files) {
  const info = new Map()
  for (const batch of chunks(files, 50)) {
    const data = await api('commons.wikimedia.org', {
      action: 'query',
      prop: 'imageinfo',
      iiprop: 'url|size|extmetadata',
      iiextmetadatafilter: 'Artist|Credit|LicenseShortName|UsageTerms',
      titles: batch.map((f) => `File:${f}`).join('|'),
    })
    const alias = new Map()
    for (const n of data.query.normalized ?? []) alias.set(n.to, n.from)
    for (const page of data.query.pages) {
      const ii = page.imageinfo?.[0]
      const key = (alias.get(page.title) ?? page.title).replace(/^File:/, '')
      if (ii) info.set(key, ii)
    }
  }
  return info
}

const entries = Object.entries(SOURCES)
const leads = await leadImages(entries.filter(([, s]) => typeof s === 'string').map(([, s]) => s))
const wanted = new Map()
const missing = []
for (const [id, source] of entries) {
  const file = typeof source === 'string' ? leads.get(source) : source.file
  if (file) wanted.set(id, file.replace(/_/g, ' '))
  else missing.push(`${id} (no lead image for "${source}")`)
}

const infos = await fileInfo([...new Set(wanted.values())])
const photos = {}
for (const [id, file] of wanted) {
  const ii = infos.get(file)
  const license = plain(ii?.extmetadata?.LicenseShortName?.value)
  if (!ii) {
    missing.push(`${id} (no Commons file ${file})`)
    continue
  }
  if (!FREE.test(license)) {
    missing.push(`${id} (licence "${license || 'unknown'}" for ${file})`)
    continue
  }
  // URL-encoded, without the tracking query the API appends
  const path = ii.url.split('?')[0].split('/wikipedia/commons/')[1]
  if (!path) {
    missing.push(`${id} (not on Commons: ${ii.url})`)
    continue
  }
  const artist = plain(ii.extmetadata?.Artist?.value) || plain(ii.extmetadata?.Credit?.value) || 'Unknown'
  photos[id] = {
    path,
    w: ii.width,
    h: ii.height,
    credit: artist.length > 80 ? `${artist.slice(0, 77)}…` : artist,
    license,
  }
}

const body = `/**
 * Generated by scripts/mineral-photos.mjs: do not edit by hand.
 * Photos are hosted on Wikimedia Commons under the licence listed with each.
 */
export interface MineralPhoto {
  /** URL-encoded path under upload.wikimedia.org/wikipedia/commons/ */
  path: string
  w: number
  h: number
  credit: string
  license: string
}

export const MINERAL_PHOTOS: Record<string, MineralPhoto> = ${JSON.stringify(photos, null, 2)}
`
writeFileSync(OUT, body)
console.log(`Wrote ${Object.keys(photos).length} of ${entries.length} photos to src/data/mineral-photos.ts`)
if (missing.length) console.log(`Missing:\n  ${missing.join('\n  ')}`)
