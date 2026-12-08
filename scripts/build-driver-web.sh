#!/usr/bin/env bash
# Builds the Flutter driver app for the web using keys from convoyr/.env.local (never committed).
set -euo pipefail
cd "$(dirname "$0")/.."
set -a; source .env.local; set +a
export PATH="$HOME/development/flutter/bin:$PATH"
cd driver_app
flutter build web --release \
  --dart-define=SUPABASE_URL="$NEXT_PUBLIC_SUPABASE_URL" \
  --dart-define=SUPABASE_ANON_KEY="${NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:-$NEXT_PUBLIC_SUPABASE_ANON_KEY}" \
  --dart-define=DEMO_DRIVER_EMAIL="${DEMO_DRIVER_EMAIL:-driver@convoyr-demo.app}" \
  --dart-define=DEMO_DRIVER_PASSWORD="$DEMO_DRIVER_PASSWORD"
echo "Built driver_app/build/web"
