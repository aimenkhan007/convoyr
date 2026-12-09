# Convoyr

Trucking dispatch portfolio demo. One repo, three parts sharing one Supabase project:

- `web/` Next.js (App Router, TypeScript, Tailwind v4) for dispatchers. npm, not pnpm.
- `driver_app/` Flutter app for drivers (web build is deployed for the demo).
- `supabase/` migrations, edge function `simulate-trucks`, `config.jsonc`.
- `docs/` screenshots in `docs/screenshots/`, design mockups in `docs/design/`. `docs/BUILD_GUIDE.pdf` is local only (gitignored).

## Rules
- Never print or commit keys. Secrets live in `web/.env.local` and `.env.local` (gitignored).
- Every business table has `org_id`; RLS is on for every table. Staff (`owner`,`dispatcher`) get full access in their org; drivers only see their own loads.
- Demo org id is `00000000-0000-0000-0000-000000000001`. Sample data lives in `reset_demo()`, all dates relative to `now()`.
- Driver status changes go through `driver_set_status(load_id, status)`, which only allows the next step.
- Brand: navy `#0B1220`, amber `#F59E0B`, blue `#2563EB`; fonts Inter + Space Grotesk.
- Run `npm run check` in `scripts/` (`node scripts/check-sql.mjs`) to validate migrations in PGlite when Docker is not available.
- Commit after each phase with clear messages.
