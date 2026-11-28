# Chispi

Chispi helps EV drivers in Spain find public chargers and, from Phase 2, pings you when a charger you watch frees up. It's a PWA in Spanish by default, with an English toggle, guided by Chispi the spark and your own cartoon car.

Live at **chispiapp.com** once deployed. Phase 1 runs locally.

## Stack

- SvelteKit 3 (Svelte 5 runes), Vite 8, Tailwind CSS 4, TypeScript
- MapLibre GL 6 with OpenFreeMap vector tiles, clustered with supercluster
- Cloudflare Workers with static assets, plus D1 for charger detail (free tier)
- GitHub Actions for the daily data refresh

## Run it locally

You need Node 22 or newer.

```sh
npm install
npm run dev            # http://localhost:5173
```

`npm run dev` copies the MapLibre worker into `static/vendor/` first. The repo ships a prebuilt charger snapshot in `static/data/`, so the map works straight away.

Open `http://localhost:5173` on your phone (same Wi-Fi, use the Network URL Vite prints) to try it as an installed app. iOS needs HTTPS for install and notifications, so test those after deploy.

### Rebuild the charger data

The snapshot comes from Open Charge Map. Two ways to build it:

```sh
# A. No key: use the public OCM export on GitHub (what Phase 1 uses)
git clone --depth 1 https://github.com/openchargemap/ocm-export ../openchargemap/ocm-export
npm run data:build

# B. With an OCM API key (free at openchargemap.org): live API
cp .dev.vars.example .dev.vars   # then put your key in OCM_API_KEY
OCM_API_KEY=... npm run data:build -- --api

# Add the DGT NAP feed too (experimental, see below)
npm run data:build -- --nap
```

The build merges sources, drops duplicates within 30 m that share an operator, and writes:

| File | What it holds |
| --- | --- |
| `static/data/chargers.json` | Compact snapshot the map loads (about 450 KB gzipped) |
| `static/data/details/0..63.json` | Full charger records in 64 shards, used as a fallback for detail |
| `.data/seed.sql` | Upsert script for D1 |

### Local D1 (optional)

Detail pages read D1 when it's bound and fall back to the static shards when it isn't, so you can skip this.

```sh
npm run db:migrate:local
npm run db:seed:local
npx wrangler dev        # serves the built Worker with local D1
```

### Checks

```sh
npm run check     # svelte-check + TypeScript
npm run build
```

## Deploy to Cloudflare

Nothing below has been run yet. Each step creates or changes something on your Cloudflare or GitHub account, so we'll do it together after you approve.

1. Log in: `npx wrangler login`
2. Create the database: `npx wrangler d1 create chispi`, then paste the `database_id` it prints into `wrangler.jsonc` (replace the zeros).
3. Create the tables and load the data:
   ```sh
   npm run db:migrate
   npm run data:build && npm run db:seed
   ```
4. Deploy: `npm run deploy`. The first deploy creates the `chispi` Worker.
5. Domain: add `chispiapp.com` to Cloudflare as a zone (change the nameservers at your registrar). The `routes` block in `wrangler.jsonc` then attaches `chispiapp.com` and `www.chispiapp.com` to the Worker on the next deploy.
6. Daily refresh: put the repo on GitHub and add three repository secrets under Settings → Secrets and variables → Actions:
   - `OCM_API_KEY`
   - `CLOUDFLARE_API_TOKEN` (a token with Workers Scripts: Edit and D1: Edit)
   - `CLOUDFLARE_ACCOUNT_ID`

   `.github/workflows/refresh-data.yml` runs at 03:17 UTC each day. It rebuilds the data, upserts D1 and redeploys. You can also start it by hand from the Actions tab.

### Why Workers and not Pages

`@sveltejs/adapter-cloudflare` 9 dropped Pages support, so the app deploys as a Worker with static assets. You get the same free tier and custom domain. The map loads `chargers.json` as a static file, which uses no Worker CPU, and only charger detail hits the Worker.

### Why the refresh runs on GitHub Actions

Free Workers get 10 ms of CPU per run. Parsing and merging 19,000 chargers takes seconds, so the import runs on a free GitHub Actions runner instead. The Worker cron stays free for Phase 2's small checks on watched chargers.

### Secrets

Keep keys in `.dev.vars` locally (git ignores it) and in Wrangler secrets (`npx wrangler secret put NAME`) or GitHub secrets in production. No key lives in the code.

## Project layout

```
src/
  lib/
    cars/        car specs (cars.json, with a source per entry), SVG bodies, CarCharacter
    chispi/      the mascot and setChispiState()
    components/  Sheet, BatteryLiquid, SparkToggle, HeartBolt, TabBar, FilterPanel…
    data/        types, OCM + DGT NAP parsers, merge/dedupe, D1 SQL helpers
    i18n/        es.json, en.json, t()
    map/         MapView, brand map style, marker CSS
    server/      charger lookup (D1 or static shard)
    stores/      settings, garage, filters, favourites, location, chargers
  routes/
    bienvenida/            onboarding
    (map)/                 map + list sheet, cargador/[id] detail sheet
    (tabs)/garaje|alertas|ajustes
    api/chargers/[id]      charger detail JSON
  service-worker.ts        offline shell, tile cache, data stale-while-revalidate
scripts/                   build-data.ts, copy-vendor.mjs
migrations/                D1 schema
docs/live-data-research.md where live availability could come from
```

## Availability and honesty

Phase 1 shows no live availability. Each charger shows "Sin datos en directo" and, separately, the static condition Open Charge Map reports (operational, out of order, unknown) with its source and how long ago someone verified it. Free and busy marker styles exist, but only a real feed will drive them. Any status the app shows names its source and age. The dev-only "Simular cargador liberado" button labels its result "Simulación".

`docs/live-data-research.md` covers where live data could come from.

## Data and attributions

- **Charger data:** © [Open Charge Map](https://openchargemap.org) contributors, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The app credits OCM on the map and on each charger.
- **DGT National Access Point** (experimental importer): [nap.dgt.es](https://nap.dgt.es), Spanish Ministry for Ecological Transition static charger table, CC BY 4.0. The importer hasn't run against the live file yet.
- **Map tiles:** [OpenFreeMap](https://openfreemap.org), map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, ODbL.
- **Car specs:** each entry in `src/lib/cars/cars.json` links its source (manufacturer press kits, ADAC, EV Database, InsideEVs). The app shows the source in Mi Garaje.
- **Fonts:** Fredoka and Inter, SIL Open Font License, via Fontsource.
- **Characters:** Chispi and the cars are original drawings. No manufacturer logos, badges or wordmarks appear anywhere; model names show only as plain text so you can pick your car.
