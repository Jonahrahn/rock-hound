<p align="center">
  <img src="public/logo.svg" width="120" height="120" alt="Rock Hound logo: a beagle in a miner's helmet" />
</p>

<h1 align="center">Rock Hound</h1>

<p align="center">
  A free rockhounding map of North America.<br />
  120 hand-picked dig sites, 123,000+ USGS mine and prospect records, and a trip planner that exports to your GPS.
</p>

<p align="center">
  <img src="docs/screenshot.jpg" alt="Rock Hound on desktop: Utah and Nevada with USGS records as small dots, curated digs as gold pins, and the Topaz Mountain details card open" width="860" />
</p>

## Features

- **Curated digs.** 120 field-tested collecting spots: fee digs, public land, and permit areas. Each has access notes, difficulty, best season, what to bring, and the rules.
- **Mineral field guide.** Tap any mineral on a site card to see a real photo of it, its hardness on the Mohs scale, formula, crystal system, and tips for spotting it in the field. Browse all 124 minerals, gems, rocks, and fossils from the map toolbar, then jump straight to the digs that have one.
- **USGS records.** Every useful entry from the USGS Mineral Resources Data System, drawn as small dots that trace the mining districts. Hover a dot for its name and commodities, or click for the full record.
- **A list that follows the map.** Pan and zoom, and the sidebar lists what's in view, with curated digs first. Search across everything ("agate oregon"), or filter by region, mineral, access, and difficulty.
- **Near me.** Jump to your location and sort everything by distance.
- **Trip planner.** Save sites to a trip, then download it as GPX for a GPS or phone app, or copy it as text. Your trip stays in your browser.
- **Shareable links.** Every site has its own URL (`#site=…`).
- **Three base maps:** terrain, streets, and satellite.
- **Works on phones.** The map sits above the list, and site details open in a bottom sheet.

<p align="center">
  <img src="docs/screenshot-mobile.jpg" alt="Rock Hound on a phone: map with a selected site and its details in a bottom sheet" width="300" />
</p>

## Collect responsibly

Rock Hound is a starting point for research, not permission to collect.

- **USGS records are not collecting sites.** Many are private land, active mining claims, or old workings. Records can be decades old. Check land status and claims (for example with BLM's [MLRS](https://mlrs.blm.gov/)) before you go.
- **Never enter mine workings.** Old shafts and adits kill people every year. *Stay out and stay alive.*
- **Rules change.** Fee digs set their own rules and prices, and public land rules differ by agency. Confirm them before you travel.
- Leave gates as you found them, fill your holes, and pack out your trash.

## Getting started

You need [Node.js](https://nodejs.org/) 20.19 or newer.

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
  lat: 39.4567,
  lng: -114.752,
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
}
```

Before you open a pull request:

- Make sure collecting there is legal and the access information is current.
- Place coordinates at the parking area or collecting area, not at a private home.
- Run `npm run lint` and `npm run build`.

## How it works

- **Data pipeline.** `scripts/import-mrds.mjs` downloads the MRDS CSV, keeps the records a hobby collector might care about, and writes one compact JSON file per state or province. That shrinks about 90 MB of JSON down to about 14 MB.
- **Loading.** The app fetches the region files in parallel and indexes them on a 1° grid, so filtering and "what's in view" stay fast with 100,000+ points.
- **Mineral photos.** `scripts/mineral-photos.mjs` picks a photo for each guide entry from Wikimedia Commons, keeps only freely licensed ones, and records the photographer and license. The app loads right-sized thumbnails straight from Commons, so no photos are stored in the repo.
- **Drawing.** All markers go on a canvas layer over [Leaflet](https://leafletjs.com/). USGS dots are stamped from a pre-rendered sprite, curated pins are drawn on top, and hover and click use a screen-space grid to find the nearest point.

Built with React, TypeScript, Vite, and Leaflet.

## Data and credits

- **Mine and prospect records:** [USGS Mineral Resources Data System](https://mrdata.usgs.gov/mrds/) (public domain).
- **Terrain map:** [OpenTopoMap](https://opentopomap.org/) (CC-BY-SA), based on [OpenStreetMap](https://www.openstreetmap.org/copyright) data and SRTM elevation.
- **Street map:** © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.
- **Satellite imagery:** Esri, Maxar, Earthstar Geographics.
- **Mineral photos:** [Wikimedia Commons](https://commons.wikimedia.org/) contributors, under CC0, CC BY, CC BY-SA, or public domain. Each photo's author and license are shown on its card and listed in `src/data/mineral-photos.ts`.

These tile services are free but have usage policies. If your deployment gets a lot of traffic, review the policies or switch to a commercial tile provider in `src/lib/tiles.ts`.

## License

The code is released under the [MIT License](LICENSE). USGS data is in the public domain. Map tiles, imagery, and mineral photos belong to their creators and follow their own licenses.
