# Convoyr Driver

Flutter app for drivers, sharing the Supabase backend with the dispatcher web app. Live web build: https://convoyr-driver.vercel.app (tap "Use demo driver").

![Today screen](../docs/screenshots/driver-today.png)

- **Today:** current load, next stop with navigation and a call button, hours-of-service rings (drive, shift, cycle).
- **One button per status step.** The app calls `driver_set_status()`, which only allows the next step and needs a POD before "delivered".
- **Proof of delivery:** photos, receiver name and signature, uploaded to a private Storage bucket. The upload creates the invoice in the database.
- **Live location:** `driver_ping()` while a load is active. The dispatcher's map updates through Realtime.
- **Loads, Docs, Pay** tabs. Drivers only ever see their own loads (row-level security).

Stack: Flutter 3, Riverpod, go_router, supabase_flutter, geolocator, image_picker, signature.

## Run

Config comes in through `--dart-define`, so no keys live in the source:

```bash
flutter run \
  --dart-define=SUPABASE_URL=https://<ref>.supabase.co \
  --dart-define=SUPABASE_ANON_KEY=<publishable key> \
  --dart-define=DEMO_DRIVER_EMAIL=... --dart-define=DEMO_DRIVER_PASSWORD=...
```

Or `../scripts/build-driver-web.sh` to build the web version from the repo's `.env.local`.
