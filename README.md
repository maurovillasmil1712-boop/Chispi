# Chispi

Chispi helps EV drivers in Spain find public chargers and pings you when a charger you watch frees up. It's a PWA in Spanish by default, with an English toggle, guided by Chispi the spark and your own cartoon car. A Capacitor wrapper turns the same code into iOS and Android apps.

Live at **[chispiapp.com](https://chispiapp.com)** since 28 November 2026.

## What it does

| Area | What you get |
| --- | --- |
| Map | 19,000 chargers from Open Charge Map, clustered, with filters for your car's connector, power, public access and "Solo libres". A cluster that holds a charger someone reported free shows a mint count. |
| Mi Garaje | 20 cartoon versions of popular EVs plus a generic one (eyes in the headlights, no logos), each with real battery and charging specs and a source link. The app works out time to 80 % for your car at each charger. |
| Favourites | Heart a charger. Favourites stay on the device and sync to the server once you turn on alerts or sign in. |
| Alerts | Watch single chargers, or add a zone rule: "any charger within X km, at least Y kW, with my connector". Quiet hours, a cap per hour, pause for 1 h, 3 h or until 8:00 tomorrow, and a "Dejar de vigilar" button on each notification. |
| Live status | Drivers report "Acabo de enchufar", "Me acabo de ir" or "No funciona". Each report expires, and the app shows who reported it, how long ago and when it runs out. |
| Accounts | Optional. Alerts work with an anonymous device id. A magic link by email links your devices so favourites and rules follow you. |
| Native apps | Capacitor 8 projects in `android/` and `ios/`, with native push through Firebase Cloud Messaging. |

## Stack

- SvelteKit 3 (Svelte 5 runes), Vite 8, Tailwind CSS 4, TypeScript
- MapLibre GL 6 with OpenFreeMap vector tiles, clustered with supercluster
- Cloudflare Workers with static assets, D1 for charger detail, devices, alerts and check-ins, and a cron trigger every 2 minutes (free tier)
- Web Push (RFC 8291 encryption and VAPID) written on WebCrypto, so the Worker needs no Node libraries
- Firebase Cloud Messaging HTTP v1 for the native apps
- Resend for magic-link emails (optional)
- GitHub Actions for the daily data refresh
- Capacitor 8 for iOS and Android

## Run it locally

You need Node 22 or newer.

```sh
npm install
npm run dev            # http://localhost:5173
```

`npm run dev` copies the MapLibre worker into `static/vendor/` first. The repo ships a prebuilt charger snapshot in `static/data/`, so the map works straight away. Alerts, check-ins and accounts need the local backend below.

Open `http://localhost:5173` on your phone (same Wi-Fi, use the Network URL Vite prints) to try it as an installed app. iOS needs HTTPS for install and notifications, so test those after deploy.

### Local backend (alerts, check-ins, accounts)

```sh
cp .dev.vars.example .dev.vars
npm run vapid                 # prints a VAPID key pair: paste both lines into .dev.vars
node -e "console.log(crypto.randomUUID()+crypto.randomUUID())"   # paste as CRON_SECRET
npm run db:migrate:local      # creates the tables in a local D1 file under .wrangler/
npm run dev
```

`npm run dev` reads `.dev.vars` and the local D1 through Miniflare, so the API answers on the same port. Leave `RESEND_API_KEY` empty: the app then shows the sign-in link on screen instead of emailing it. Desktop Chrome and Firefox allow push on `localhost`, so you can watch a charger, press "Me acabo de ir" from a second browser profile and see the notification arrive.

The check-in sends the first alerts at once. The cron sends whatever is left. In dev, nothing runs the cron, so call it by hand when you need it:

```sh
curl -X POST localhost:5173/api/cron/tick \
  -H "x-cron-secret: $CRON_SECRET" -H "content-type: application/json" -H "origin: http://localhost:5173" -d '{}'
```

To test the real Worker, cron included: `npm run build && npx wrangler dev --test-scheduled`, then open `http://localhost:8787/__scheduled`.

### Rebuild the charger data

The snapshot comes from Open Charge Map. Two ways to build it:

```sh
# A. No key: use the public OCM export on GitHub
git clone --depth 1 https://github.com/openchargemap/ocm-export ../openchargemap/ocm-export
npm run data:build

# B. With an OCM API key (free at openchargemap.org): live API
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

To load charger detail into the local D1 too: `npm run db:seed:local`. Detail pages fall back to the static shards when D1 has no row, so you can skip it.

### Checks

```sh
npm run check       # svelte-check + TypeScript
npm run build       # Worker build, then scripts/add-cron.mjs adds the scheduled handler
npm run build:app   # static build for the native apps, in build-app/
```

## Deploy to Cloudflare

Steps 1 to 6 ran on 28 November 2026: the D1 database lives in Western Europe, both migrations are applied, and the Worker serves chispiapp.com with the 2-minute cron. The charger table in D1 is still empty, so detail pages read the static shards. Step 7 hasn't run yet. Each step creates or changes something on your Cloudflare, GitHub, Resend or Firebase account, so we do them together after you approve.

Before you add the GitHub secrets in step 7, merge `phases-2-4` into `main`: the refresh workflow redeploys `main`, and an older `main` would replace the live alerts code.

1. Log in: `npx wrangler login`
2. Create the database: `npx wrangler d1 create chispi`, then paste the `database_id` it prints into `wrangler.jsonc` (replace the zeros).
3. Create the tables and load the data:
   ```sh
   npm run db:migrate
   npm run data:build && npm run db:seed
   ```
4. Set the secrets. Generate a fresh VAPID pair for production with `npm run vapid`; don't reuse your local one.
   ```sh
   npx wrangler secret put VAPID_PUBLIC_KEY
   npx wrangler secret put VAPID_PRIVATE_KEY
   npx wrangler secret put VAPID_SUBJECT       # mailto:hola@chispiapp.com
   npx wrangler secret put CRON_SECRET
   npx wrangler secret put PUBLIC_ORIGIN       # https://chispiapp.com
   ```
5. Deploy: `npm run deploy`. The first deploy creates the `chispi` Worker and its cron trigger (`*/2 * * * *` in `wrangler.jsonc`).
6. Domain: add `chispiapp.com` to Cloudflare as a zone (change the nameservers at your registrar). The `routes` block in `wrangler.jsonc` then attaches `chispiapp.com` and `www.chispiapp.com` to the Worker on the next deploy.
7. Daily refresh: add three repository secrets under Settings → Secrets and variables → Actions:
   - `OCM_API_KEY`
   - `CLOUDFLARE_API_TOKEN` (a token with Workers Scripts: Edit and D1: Edit)
   - `CLOUDFLARE_ACCOUNT_ID`

   `.github/workflows/refresh-data.yml` runs at 03:17 UTC each day. It rebuilds the data, upserts D1 and redeploys. You can also start it by hand from the Actions tab.

Optional extras, each with its own sign-up:

- **Accounts by email:** create a Resend account, verify `chispiapp.com` as a sending domain, then `wrangler secret put RESEND_API_KEY` and `MAIL_FROM`. Without the key the app hides accounts and everything else still works.
- **Native push:** see [Native apps](#native-apps) for the Firebase steps, then `wrangler secret put FCM_SERVICE_ACCOUNT` with the service account JSON on one line.

### Why Workers and not Pages

`@sveltejs/adapter-cloudflare` 9 dropped Pages support, so the app deploys as a Worker with static assets. You get the same free tier and custom domain. The map loads `chargers.json` as a static file, which uses no Worker CPU.

SvelteKit 3 no longer passes `platform` to server code on Cloudflare. The server reads bindings from `cloudflare:workers` instead (`src/lib/server/env.ts`), and the adapter stubs that module in `npm run dev`.

### The cron

Workers cron triggers call a `scheduled` handler, which SvelteKit doesn't generate. After `vite build`, `scripts/add-cron.mjs` writes a small wrapper Worker that keeps SvelteKit's `fetch` and adds `scheduled`. The handler calls `/api/cron/tick` inside the same Worker with `CRON_SECRET`. Each tick sends up to 12 queued alerts; once an hour it also deletes expired check-ins, sign-in links and dead push subscriptions.

### Why the refresh runs on GitHub Actions

Free Workers get 10 ms of CPU per run. Parsing and merging 19,000 chargers takes seconds, so the import runs on a free GitHub Actions runner. The cron only does small jobs: 720 runs a day, well inside the free 100,000 requests.

### Secrets

Keep keys in `.dev.vars` locally (git ignores it) and in Wrangler secrets or GitHub secrets in production. No key lives in the code. `.dev.vars.example` lists each one with a comment.

## Native apps

The apps bundle a static build of the same SvelteKit code (`npm run build:app`, adapter-static, output in `build-app/`) and call the deployed API at `https://chispiapp.com` (`VITE_API_BASE` in `.env.app`). Deploy the Worker before you test alerts in the apps.

```sh
npm run cap:android   # builds, syncs and opens Android Studio
npm run cap:ios       # builds, syncs and opens Xcode (macOS only)
```

The app id is `com.chispiapp.app`. Icons, splash screens, the notification icon (`ic_stat_chispi`) and the location and notification permissions are already in both projects.

### Android push

1. Create a Firebase project (free) and add an Android app with package `com.chispiapp.app`.
2. Download `google-services.json` into `android/app/`. The Gradle build picks it up when the file exists.
3. In Firebase → Project settings → Service accounts, generate a private key. Put the JSON on one line into `FCM_SERVICE_ACCOUNT` (Wrangler secret, and `.dev.vars` for local tests).

A debug build installed from Android Studio over USB costs nothing. Publishing on Google Play needs a developer account with a one-time US$25 fee ([Google Play help](https://support.google.com/googleplay/android-developer/answer/6112435)).

### iOS push

iOS hands the app a raw APNs token, and the Worker only speaks FCM, so the iOS app needs Firebase to forward its token. Until you do the steps below, the iOS app shows alerts as not switched on yet instead of saving a token it can't use.

Native push on iOS needs a paid Apple Developer Program membership (US$99 a year). A free Apple ID can run the app on your own iPhone from Xcode, but can't use the Push Notifications capability ([Apple's membership comparison](https://developer.apple.com/support/compare-memberships)). Until then, iPhone users get alerts through the PWA: on iOS 16.4 and later, Web Push works once you add Chispi to the home screen, and the Alertas tab walks you through it.

With a membership, follow [Capacitor's Firebase push guide](https://capacitorjs.com/docs/guides/push-notifications-firebase):

1. Add an iOS app with bundle id `com.chispiapp.app` to the Firebase project and put `GoogleService-Info.plist` in `ios/App/App/`.
2. Add the `FirebaseMessaging` Swift package in Xcode.
3. In `AppDelegate.swift`, configure Firebase and pass the FCM token to Capacitor in `didRegisterForRemoteNotificationsWithDeviceToken`.
4. Turn on the Push Notifications capability (it adds the `aps-environment` entitlement). `UIBackgroundModes` → `remote-notification` is already in `Info.plist`.
5. Create an APNs key in the Apple Developer portal and upload it in Firebase → Project settings → Cloud Messaging.

## How alerts work

1. A driver taps "Me acabo de ir" at a charger. The status flips to free (from busy, broken or no data).
2. `src/lib/server/notify.ts` finds everyone watching that charger, plus every zone rule whose circle, minimum power and connectors cover it.
3. It drops the driver who reported it, anyone paused, anyone inside their quiet hours (in their own time zone), anyone over their hourly cap and anyone told about this charger in the last 20 minutes.
4. The rest go into the `outbox` table. A few send at once; the cron sends the rest within 2 minutes.
5. Each alert goes out as Web Push (encrypted in the Worker) or through FCM for the native apps. When a push service reports a subscription as gone, the Worker deletes it.

The notification says which charger freed up, who reported it and when. "Abrir" opens the charger in the app; "Dejar de vigilar" stops that watch without opening anything.

### Sign-in by magic link

You type your email, and Resend sends a link to `https://chispiapp.com/cuenta?t=…`. That page asks you to press "Confirmar" before it signs you in, because some mail apps open links to scan them. Signing in moves the device's watches, rules and favourites into the account. Links expire after 20 minutes and work once.

## Availability and honesty

Spain has no open live feed for charger availability yet (see `docs/live-data-research.md`). So every live status in Chispi comes from a driver who pressed a button, and the app says so:

| Report | Status | Expires after |
| --- | --- | --- |
| Acabo de enchufar | Ocupado | 45 min |
| Me acabo de ir | Libre | 20 min |
| No funciona | No funciona | 24 h |

- Each status shows its source and age: "Lo reportó un conductor de Chispi · hace 4 min · caduca en 16 min", plus how many drivers confirmed it.
- When a report expires, the charger goes back to "Sin datos en directo". The app never guesses.
- The check-in buttons only appear within 2 km of the charger. The server limits each device to 40 reports a day, no repeat of the same report at one charger within 3 minutes, and 3 reports at one charger in 10 minutes.
- The static condition from Open Charge Map (operational, out of order, unknown) stays separate, with its own source and verification date.
- The dev-only "Simular cargador liberado" button labels its result "Simulación".

When a licensed feed appears (REVE or the DGT NAP), it plugs into `src/lib/server/live.ts` as another source, and the cron already has a slot for polling it.

## Project layout

```
src/
  lib/
    alerts/      zone rule editor and coverage helpers
    cars/        car specs (cars.json, with a source per entry), SVG bodies, CarCharacter
    chispi/      the mascot and setChispiState()
    client/      API client (device id, re-register on 401), push setup for web and native
    components/  Sheet, BatteryLiquid, SparkToggle, HeartBolt, TabBar, FilterPanel, ChargerCard…
    data/        types, OCM + DGT NAP parsers, merge/dedupe, D1 SQL helpers
    i18n/        es.json, en.json, t()
    map/         MapView, brand map style, marker CSS
    server/      env and bindings, device auth, charger lookup, live status, notify,
                 Web Push, FCM, rules
    stores/      settings, garage, filters, favourites, location, chargers, live, me, view
  routes/
    bienvenida/            onboarding
    cuenta/                magic-link confirmation
    (map)/                 map + list sheet, cargador/[id] detail sheet with check-ins
    (tabs)/garaje|alertas|ajustes
    api/                   chargers, device, me, favourites, watches, rules, checkins, live,
                           push (key, subscribe, test), auth (magic, verify, logout), cron/tick
  service-worker.ts        offline shell, tile cache, data stale-while-revalidate, push and
                           notification buttons
scripts/                   build-data.ts, copy-vendor.mjs, add-cron.mjs, vapid.mjs
migrations/                D1 schema (0001 chargers, 0002 devices, alerts, check-ins, accounts)
android/, ios/             Capacitor projects
docs/live-data-research.md where live availability could come from
```

## Data and attributions

- **Charger data:** © [Open Charge Map](https://openchargemap.org) contributors, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The app credits OCM on the map and on each charger.
- **DGT National Access Point** (experimental importer): [nap.dgt.es](https://nap.dgt.es), Spanish Ministry for Ecological Transition static charger table, CC BY 4.0. The importer hasn't run against the live file yet.
- **Live status:** reports from Chispi drivers, labelled as such. No third-party live data.
- **Map tiles:** [OpenFreeMap](https://openfreemap.org), map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, ODbL.
- **Car specs:** each entry in `src/lib/cars/cars.json` links its source: [EV Database](https://ev-database.org) for most, plus the Mercedes-Benz press kit, ADAC and InsideEVs. The app shows the source in Mi Garaje.
- **Fonts:** Fredoka and Inter, SIL Open Font License, via Fontsource.
- **Characters:** Chispi and the cars are original drawings. No manufacturer logos, badges or wordmarks appear anywhere; model names show only as plain text so you can pick your car.
