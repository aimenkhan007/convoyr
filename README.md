# Convoyr

**Dispatch, track and bill every load from one screen.** A trucking dispatch system with a web app for dispatchers, a Flutter app for drivers and one shared Supabase backend.

![Dispatch board](docs/design/dispatch-board.png)

**Live demo:** _add the Vercel URL_ · **Driver app (web):** _add the driver URL_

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
docs/         build guide and design screens
```

## Run it locally

You need Node 20+, the Flutter SDK and a Supabase project (or Docker for `npx supabase start`).

```bash
cp .env.example .env.local            # fill in your Supabase URL and keys, demo passwords
npm install && node scripts/check-sql.mjs   # applies all migrations in PGlite and runs 27 RLS and flow checks
npx supabase link --project-ref <ref> && npx supabase db push
node scripts/create-demo-users.mjs    # creates the two demo logins and seeds the data
cp .env.local web/.env.local && cd web && npm install && npm run dev
```

Driver app: `scripts/build-driver-web.sh`, or `flutter run` in `driver_app/` with the same `--dart-define` values the script passes.

## Deploy

`scripts/deploy.sh` pushes the database, deploys the edge function, creates the demo users and deploys both apps to Vercel. Run `npx supabase login` and `npx vercel login` first.

## About this project

Convoyr is a portfolio demo by [Aimen Khan](https://aimen-khan.vercel.app). It is inspired by trucking dispatch systems I designed and built in a team for logistics clients (under NDA). Convoyr is my own independent rebuild with fictional companies, people and loads.
