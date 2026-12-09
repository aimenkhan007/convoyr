# Convoyr

**Dispatch, track and bill every load from one screen.** A trucking dispatch system with a web app for dispatchers, a Flutter app for drivers and one shared Supabase backend.

**[Live demo](https://convoyr.vercel.app)** (one click, no signup) · **[Driver app](https://convoyr-driver.vercel.app)** (tap "Use demo driver") · fictional data, resets nightly

![Dispatch board with best-fit driver ranking](docs/screenshots/dispatch-board.png)

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/overview.png" alt="Overview"><br><sub>Overview: active loads, on-time rate, revenue, fleet use</sub></td>
    <td width="50%"><img src="docs/screenshots/fleet-map.png" alt="Live fleet map"><br><sub>Live map: trucks move every minute along their routes</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/load-detail.png" alt="Load record"><br><sub>Load record: stops, documents, charges, activity log</sub></td>
    <td><img src="docs/screenshots/landing.png" alt="Landing page"><br><sub>Landing page with one-click demo</sub></td>
  </tr>
</table>

<p>
  <img src="docs/screenshots/driver-today.png" alt="Driver app" width="260">
  &nbsp;&nbsp;
  <img src="docs/screenshots/tracking.png" alt="Customer tracking link" width="260">
</p>
<sub>Left: Flutter driver app with today's load and hours-of-service rings. Right: the public tracking link a customer gets (no prices, no driver details).</sub>

## Features

- **One-click demo** with a carrier of 42 trucks, 25 drivers and a month of freight. The data resets every night at 03:00 UTC.
- **Dispatch board** with drag and drop between columns. Two browser tabs stay in sync over Supabase Realtime.
- **Best-fit drivers.** A SQL function scores free drivers 0–100 by distance to pickup, drive time left and equipment.
- **Live fleet map** (MapLibre) whose trucks move once a minute, fed by a database-side simulator.
- **Load record** with route progress, stops, documents, charges, driver pay and an activity log.
- **Driver app** with today's load, one button per status step, hours-of-service rings and proof of delivery (photos, receiver name, signature).
- **Automatic invoices.** A trigger bills the load the moment the POD lands.
- **Customer tracking link** that shows ETA and position, with no prices and no driver details.

## Architecture

```mermaid
flowchart LR
  W[Next.js web app<br/>dispatchers] -->|SSR + server actions| S
  D[Flutter driver app<br/>iOS · Android · web] -->|supabase_flutter| S
  T[Public tracking page] -->|get_tracking RPC| S
  subgraph S[Supabase]
    A[Auth] --- P[(Postgres + RLS)]
    P --- R[Realtime]
    P --- ST[Storage: documents bucket]
    C[pg_cron] -->|every minute| SIM[simulate_trucks]
    C -->|03:00 UTC| RST[reset_demo]
  end
```

## Security: each carrier's data is walled off

Every carrier is a separate tenant in one database. Isolation is enforced by Postgres row-level security, not by the app, so a bug in the web or driver code can't leak another carrier's data.

It is tested two ways:

- **`node scripts/check-sql.mjs`**: 33 checks on a local Postgres (PGlite). A second carrier is created and tries to read, update, delete and insert the first carrier's loads, assign its drivers, upload into its file folder and move itself into it. All are refused, and the first carrier's data is checked unchanged afterwards. It also covers driver limits (own load only, no skipping status steps, no delivery without a POD).
- **`node scripts/check-live-isolation.mjs`**: the same attacks against the deployed Supabase project. It creates a throwaway rival carrier, signs in with the public key a browser has, confirms 0 rows across all nine business tables and every write blocked, then deletes the test carrier.

### Decisions worth talking about

1. **Row-level security for multi-tenancy.** Every business table has an `org_id`. Dispatchers see only their carrier; drivers see only their own loads. Drivers never write to `loads` directly: `driver_set_status()` only allows the next step and needs a POD before "delivered". The tests check that a second carrier sees zero rows of the first.
2. **Realtime instead of polling.** The board, load page and map subscribe to Postgres changes. The driver app streams its current load, so an assignment from the board appears on the phone within a second.
3. **The simulator lives in the database.** `simulate_trucks()` runs on pg_cron, so no service key has to be stored in a scheduler. An Edge Function wraps it for manual runs.

## Stack

| Part | Tech |
|---|---|
| Web | Next.js 16 (App Router), TypeScript, Tailwind CSS 4, dnd-kit, MapLibre GL, sonner |
| Driver app | Flutter 3, Riverpod, go_router, geolocator, image_picker, signature |
| Backend | Supabase: Postgres, Auth, Storage, Realtime, Edge Functions, pg_cron |
| Hosting | Vercel (web and driver web build), Supabase |

## Repo layout

```
web/          Next.js dispatcher app (+ public /track/[token] page)
driver_app/   Flutter driver app
supabase/     migrations (schema, RLS, demo data, ranking, simulator), edge function
scripts/      SQL test harness, demo user setup, builds and deploy
docs/         screenshots and design mockups
```

## Run it locally

You need Node 20+, the Flutter SDK and a Supabase project (or Docker for `npx supabase start`).

```bash
cp .env.example .env.local            # fill in your Supabase URL and keys, demo passwords
npm install && node scripts/check-sql.mjs   # applies all migrations in PGlite and runs 33 RLS and flow checks
npx supabase link --project-ref <ref> && npx supabase db push
node scripts/create-demo-users.mjs    # creates the two demo logins and seeds the data
cp .env.local web/.env.local && cd web && npm install && npm run dev
```

Driver app: `scripts/build-driver-web.sh`, or `flutter run` in `driver_app/` with the same `--dart-define` values the script passes.

## Deploy

```bash
npx supabase login && npx vercel login   # once
scripts/deploy.sh            # everything; or: scripts/deploy.sh db | web | driver
```

`db` runs the SQL checks first and stops if any fail, then pushes migrations, deploys the edge function and reseeds the demo. `web` syncs env vars to Vercel (values go in on stdin, never on the command line) and deploys. `driver` builds the Flutter web app and deploys it.

## About this project

Convoyr is a portfolio demo by [Aimen Khan](https://aimen-khan.vercel.app). It is inspired by trucking dispatch systems I designed and built in a team for logistics clients (under NDA). Convoyr is my own independent rebuild with fictional companies, people and loads.
