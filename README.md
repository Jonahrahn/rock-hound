<p align="center">
  <img src="public/logo.svg" width="120" height="120" alt="Rock Hound logo: a beagle in a miner's helmet" />
</p>

<h1 align="center">Rock Hound</h1>

<p align="center">
  A free rockhounding map of North America.<br />
  90 curated dig sites with their sources, 123,000+ USGS mine and prospect records, a land-ownership layer, and a trip planner that works offline.
</p>

<p align="center">
  <img src="docs/screenshot.jpg" alt="Rock Hound on desktop: west-central Utah with the land-ownership layer on, USGS records as small dots, curated digs as gold pins, and the Topaz Mountain card showing it is on BLM land where collecting is usually allowed" width="860" />
</p>

## Features

- **Curated digs.** 90 collecting spots: fee digs, public land, and permit areas. Each has access notes, difficulty, best season, what to bring, and the rules, plus links to its sources and how well it has been checked against them ("Checked Dec 2026", "Partly checked", or "Not yet verified"). Spot something wrong? "Report a problem" opens a pre-filled correction form.
- **Can I dig here?** Turn on the Land layer to shade BLM, Forest Service, park, tribal, military and state land. Every site card, and any spot you click on the map, shows who manages the land, whether collecting is usually allowed there, and whether active mining claims are recorded within 500 m (US only).
- **Mineral field guide.** Tap any mineral on a site card to see a real photo of it, its hardness on the Mohs scale, formula, crystal system, and tips for spotting it in the field. Browse all 124 minerals, gems, rocks, and fossils from the map toolbar, then jump straight to the digs that have one.
- **What did I find?** Pick a color, a shine, and a scratch test (fingernail, coin, knife, glass), and the guide narrows down to the likely candidates, optionally only ones recorded where the map is looking.
- **USGS records.** Every useful entry from the USGS Mineral Resources Data System, drawn as small dots that trace the mining districts. Hover a dot for its name and commodities, or click for the full record.
- **A list that follows the map.** Pan and zoom, and the sidebar lists what's in view, with curated digs first. Search across everything ("agate oregon"), or filter by region, mineral, access, and difficulty.
- **Near me.** Jump to your location and sort everything by distance.
- **Trip planner.** Save sites to a trip, then download it as GPX for a GPS or phone app, or copy it as text. Your trip stays in your browser.
- **Shareable links.** Every site has its own URL (`#site=…`).
- **Three base maps:** terrain, streets, and satellite.
- **Works on phones.** The map sits above the list, and site details open in a bottom sheet.
- **Works offline.** Install it to your home screen. The app, the USGS records, and every map area you've looked at are kept on your phone. Before a trip, **Get ready for offline** saves each stop's land status and mineral photos.

<p align="center">
  <img src="docs/screenshot-mobile.jpg" alt="Rock Hound on a phone: Glass Buttes, Oregon, on BLM land shaded by the land layer, with its details in a bottom sheet" width="300" />
</p>

## Collect responsibly

Rock Hound is a starting point for research, not permission to collect.

- **USGS records are not collecting sites.** Many are private land, active mining claims, or old workings. Records can be decades old. Check land status and claims (for example with BLM's [MLRS](https://mlrs.blm.gov/)) before you go.
- **Never enter mine workings.** Old shafts and adits kill people every year. *Stay out and stay alive.*
- **Rules change.** Fee digs set their own rules and prices, and public land rules differ by agency. Confirm them before you travel.
- **The land layer is a guide, not a survey.** BLM's land status data is approximate at boundaries, and it doesn't show private inholdings everywhere or cover Canada and Mexico.
- Leave gates as you found them, fill your holes, and pack out your trash.

## Getting started

You need [Node.js](https://nodejs.org/) 22.12 or newer.

```bash
npm install
npm run dev
```

The first run downloads the USGS MRDS dataset (about 25 MB) and builds compact JSON in `public/data/`. This takes about 30 seconds and only happens once. Both the download and the output are git-ignored.

To work on the app without the USGS data (curated sites only):

```bash
SKIP_MRDS=1 npm run dev
```

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server (builds the USGS data first if it's missing) |
| `npm run build` | Typecheck and build the static site into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Run the data checks and unit tests |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run the TypeScript compiler |
| `npm run import-mrds` | Rebuild the USGS data from the cached download |

## Deploying

The build is a static site that works from any path, so you can host `dist/` anywhere.

**GitHub Pages:** this repo includes a workflow that builds and deploys on every push to `main`.

1. Push the repo to GitHub.
2. Go to **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Push to `main`, or run the **Deploy to GitHub Pages** workflow by hand from the Actions tab.

The workflow caches the USGS download, so later deploys don't fetch it again.

## Contributing

Suggestions and fixes are welcome, especially new sites and corrections to existing ones.

**Suggest a site** with the [site suggestion form](../../issues/new?template=suggest-a-site.yml). Please include where the information comes from.

**Add a site yourself** by editing one of the files in `src/data/` (`sites.ts`, `sites-extra.ts`, or `sites-more.ts`):

```ts
{
  id: 'garnet-hill',               // unique, lowercase, used in links
  name: 'Garnet Hill',
  lat: 39.2851,
  lng: -114.9512,
  state: 'NV',                     // two-letter state or province code
  region: 'White Pine County',
  minerals: ['Garnet', 'Almandine'],
  description: 'What you find and how to find it.',
  access: 'public',                // public | fee | permit | private
  difficulty: 'moderate',          // easy | moderate | hard
  bestSeason: 'March–May, September–October',
  tools: ['Rock hammer', 'Bucket'],
  regulations: 'Who manages the land and what is allowed.',
  tip: 'Optional field tip.',
  sources: [                       // pages that back up the details, best first
    { title: 'BLM: Garnet Hill Recreation Area', url: 'https://www.blm.gov/visit/garnet-hill' },
  ],
  lastChecked: '2026-12-16',       // only once place, minerals, and access are confirmed
}
```

Before you open a pull request:

- Make sure collecting there is legal and the access information is current.
- Cite your sources. Agency, park, and operator pages are best; a site without sources shows as "Not yet verified".
- Place coordinates at the parking area or collecting area, not at a private home.
- Run `npm test`, `npm run lint`, and `npm run build`. The tests check every site's coordinates against its state, that each mineral has a guide card, and that sources are valid links.

Every mineral you list needs a field guide card: add one to `src/data/mineral-guide.ts` (or an alias to an existing card), then run `node scripts/mineral-photos.mjs` to pick its photo.

## How it works

- **Data pipeline.** `scripts/import-mrds.mjs` downloads the MRDS CSV, keeps the records a hobby collector might care about, and writes one compact JSON file per state or province. That shrinks about 90 MB of JSON down to about 14 MB.
- **Loading.** The app fetches the region files in parallel and indexes them on a 1° grid, so filtering and "what's in view" stay fast with 100,000+ points.
- **Mineral photos.** `scripts/mineral-photos.mjs` picks a photo for each guide entry from Wikimedia Commons, keeps only freely licensed ones, and records the photographer and license. The app loads right-sized thumbnails straight from Commons, so no photos are stored in the repo.
- **Land status.** The Land layer shows BLM's Surface Management Agency map tiles. Site cards ask BLM's map service who manages that exact point, and BLM's mining claims service for active claims nearby. Answers are cached, so a site you've checked works offline.
- **Offline.** A small service worker (`src/sw/service-worker.js`, built into `sw.js`) keeps the app and USGS data on the device. It stores map tiles and photos only as you view them, since the free tile services don't allow bulk downloading.
- **Drawing.** All markers go on a canvas layer over [Leaflet](https://leafletjs.com/). USGS dots are stamped from a pre-rendered sprite, curated pins are drawn on top, and hover and click use a screen-space grid to find the nearest point.

Built with React, TypeScript, Vite, and Leaflet.

## Data and credits

- **Mine and prospect records:** [USGS Mineral Resources Data System](https://mrdata.usgs.gov/mrds/) (public domain).
- **Land status and mining claims:** [Bureau of Land Management](https://www.blm.gov/) Surface Management Agency and Mineral & Land Records System services (public domain).
- **Terrain map:** [OpenTopoMap](https://opentopomap.org/) (CC-BY-SA), based on [OpenStreetMap](https://www.openstreetmap.org/copyright) data and SRTM elevation.
- **Street map:** © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.
- **Satellite imagery:** Esri, Maxar, Earthstar Geographics.
- **Mineral photos:** [Wikimedia Commons](https://commons.wikimedia.org/) contributors, under CC0, CC BY, CC BY-SA, or public domain. Each photo's author and license are shown on its card and listed in `src/data/mineral-photos.ts`.

These tile services are free but have usage policies. If your deployment gets a lot of traffic, review the policies or switch to a commercial tile provider in `src/lib/tiles.ts`.

## License

The code is released under the [MIT License](LICENSE). USGS data is in the public domain. Map tiles, imagery, and mineral photos belong to their creators and follow their own licenses.
