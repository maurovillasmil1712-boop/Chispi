# Live charger availability in Spain: where it could come from

Researched 28 November 2026 for Phase 3. Chispi's main feature (ping me when a nearby charger frees up) needs a feed that says free, busy or out of service per connector, with a timestamp. This note lists the candidates, what I could verify and what's still open.

## Summary

Spain already collects the data we need. Since April 2025, Red Eléctrica's **REVE** map shows live status (available, busy, reserved, out of service) for more than 25,600 public charge points, because Orden TED/445/2023 obliges operators of public chargers of 43 kW and up to report dynamic data to the System Operator. I found no public REVE API, licence or reuse terms. The DGT National Access Point publishes only the static charger table today, though the DATEX II standard it uses has a slot for live status.

**Recommendation:** ask REE and MITECO in writing whether REVE's live data can be reused, and in what format, before building anything on it. Meanwhile, design Phase 2 watches around a pluggable status source, so a feed slots in when one exists. Don't scrape REVE until someone confirms its terms allow it.

## Candidates

### 1. REVE (Red Eléctrica, Spanish System Operator)

- **What it shows:** live status per charge point: available, busy, reserved, out of service. Coverage: 25,600+ points, weighted to fast chargers because of the 43 kW reporting threshold.
- **Legal basis:** Orden TED/445/2023, Annex III, makes operators of public chargers of 43 kW or more send dynamic data to the System Operator. MITECO ran public consultations on the data model and obligations: K-743 (March 2025) and K-790 (December 2025).
- **Access:** I found no documented public API, open-data licence or reuse terms. The web map loads its data from REE servers, but a working endpoint is not permission to reuse it.
- **Terms:** I found nothing that forbids or permits automated access. Per the brief's rule, Chispi won't scrape it until someone confirms the terms.
- **Next step:** email REE (REVE contact) and MITECO asking about a reuse licence and whether the data will flow to the NAP.

### 2. DGT National Access Point (NAP), DATEX II

- **Today:** `EnergyInfrastructureTablePublication` (static: sites, connectors, power, operator), CC BY, refreshed every 24 h. Chispi has an importer for it (`src/lib/data/nap.ts`), untested against the live file because the cloud sandbox can't reach nap.dgt.es.
- **Live slot:** DATEX II v3.3 defines `EnergyInfrastructureStatusPublication` for exactly this data. The NAP doesn't list such a publication yet.
- **Watch out:** the pre-production NAP marks the current dataset "A EXTINGUIR 01/01/2027" (to be retired). I couldn't verify what replaces it because robots.txt blocked the fetch. Check before relying on the static importer in 2027.

### 3. Open Charge Map

- Static data only. OCM's "status" says whether a site works at all (operational, temporarily unavailable, removed), and community users verify it at irregular times. Chispi shows it as condition with its source and age, never as live availability.

### 4. Operator APIs (OCPI)

- Large networks (Iberdrola, Endesa X Way, Zunder, Tesla, Ionity, Wenea and others) exchange live status over OCPI with roaming partners. Access normally needs a commercial roaming agreement, which doesn't fit a €0 student project. Worth a polite email to one or two smaller operators later, since some share data with apps that send them drivers.

### 5. Community check-ins (Phase 3 idea)

- Drivers tap "I'm charging" or "it's broken". Chispi would label these clearly ("Reported by a Chispi driver, 12 min ago") and expire them fast. Works with no data partner, but only once enough people use the app.

## How Phase 1 prepares for this

- Each map charger has `live` (`free` | `busy` | `nodata`), `liveAt` and `liveSource`. Phase 1 sets every charger to `nodata`, and the UI shows "Sin datos en directo".
- Static condition (`operational` | `broken` | `unknown`) is a separate field from live status, so the app never mixes the two.
- Free and busy marker styles and the "charger freed" moment already exist, driven by `live`. Only the dev simulation triggers them now, labelled "Simulación".
- Watches (Phase 2) will store charger IDs and rules in D1. A small Worker cron compares the latest status per watched charger and sends Web Push when one flips from busy to free. That check is cheap enough for the free 10 ms CPU limit; the heavy daily import stays on GitHub Actions.

## What Phase 3 shipped

- Community check-ins (candidate 5) are live in the app: "Acabo de enchufar" marks a charger busy for 45 minutes, "Me acabo de ir" marks it free for 20 minutes, "No funciona" marks it broken for 24 hours. Each status names its source ("un conductor de Chispi"), its age, its expiry and how many drivers confirmed it.
- A free report at a charger that wasn't free already triggers the alerts described in the README. The cron in `src/routes/api/cron/tick/+server.ts` keeps an empty `FEEDS` list in `src/lib/server/live.ts`, ready for a licensed feed.
- Nothing scrapes REVE or any operator. The open questions below still stand.

## Open questions

1. Will REE license REVE's live data for reuse, and on what terms?
2. Will the NAP publish `EnergyInfrastructureStatusPublication`, and what replaces the dataset retiring on 1 January 2027?
3. Will REVE coverage extend below 43 kW? Most Type 2 street chargers, which the GLC plug-in hybrid uses, fall under that threshold.
