#!/usr/bin/env bash
# Deploys everything. Needs: .env.local filled in, `npx supabase login`, `npx vercel login`.
# Usage: scripts/deploy.sh [db|web|driver|all]   (default: all)
set -euo pipefail
cd "$(dirname "$0")/.."
set -a; source .env.local; set +a
what="${1:-all}"
KEY="${NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:-${NEXT_PUBLIC_SUPABASE_ANON_KEY:-}}"

if [[ $what == all || $what == db ]]; then
  echo "== Database: checks, migrations, edge function, demo users"
  node scripts/check-sql.mjs >/dev/null || { echo "SQL checks failed, not deploying"; exit 1; }
  npx supabase link --project-ref "$SUPABASE_PROJECT_REF"
  npx supabase db push --remote --yes
  npx supabase functions deploy simulate-trucks --project-ref "$SUPABASE_PROJECT_REF" --use-api --yes
  node scripts/create-demo-users.mjs
fi

if [[ $what == all || $what == web ]]; then
  echo "== Web app on Vercel (project: convoyr)"
  cd web
  npx vercel link --yes --project convoyr >/dev/null
  for k in NEXT_PUBLIC_SUPABASE_URL NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY DEMO_DISPATCH_EMAIL DEMO_DISPATCH_PASSWORD \
           NEXT_PUBLIC_MAPTILER_KEY NEXT_PUBLIC_DRIVER_APP_URL NEXT_PUBLIC_REPO_URL; do
    v="${!k:-}"; [[ $k == NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ]] && v="$KEY"
    [[ -z $v ]] && continue
    # Value goes in on stdin so it never shows up in the process list or logs; --force overwrites.
    printf '%s' "$v" | npx vercel env add "$k" production --force >/dev/null
  done
  npx vercel deploy --prod --yes
  cd ..
fi

if [[ $what == all || $what == driver ]]; then
  echo "== Driver app (Flutter web) on Vercel (project: convoyr-driver)"
  scripts/build-driver-web.sh
  # `vercel link` can write a .env.local here; never upload it.
  printf '.env*\n.vercel\n' > driver_app/build/web/.vercelignore
  cd driver_app/build/web
  npx vercel link --yes --project convoyr-driver >/dev/null
  npx vercel deploy --prod --yes
fi
