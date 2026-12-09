// Applies supabase/migrations in PGlite (Postgres in WASM) with stand-ins for Supabase's
// auth/storage schemas, then tests RLS, the driver flow and driver ranking.
// Usage: node scripts/check-sql.mjs
import { PGlite } from '@electric-sql/pglite'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = join(import.meta.dirname, '..', 'supabase', 'migrations')
const db = new PGlite()
let failures = 0
const ok = (cond, msg) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`); if (!cond) failures++ }

await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text unique);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  create publication supabase_realtime;
  grant usage on schema public, auth, storage to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
  grant all on storage.objects to authenticated;
`)

for (const f of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
  try { await db.exec(readFileSync(join(dir, f), 'utf8')); console.log(`applied ${f}`) }
  catch (e) { console.error(`ERROR in ${f}: ${e.message}`); process.exit(1) }
}

const one = async (sql, params) => (await db.query(sql, params)).rows[0]
const as = async (uid, fn) => {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${uid ?? ''}', false);`)
  try { return await fn() } finally { await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`) }
}
const fails = async (fn) => { try { await fn(); return false } catch { return true } }

// Demo users, then reset so profiles get linked
await db.exec(`insert into auth.users (email) values ('dispatch@convoyr-demo.app'), ('driver@convoyr-demo.app'), ('b@other.test')`)
await db.exec(`select reset_demo()`)
await db.exec(`select reset_demo()`) // twice: must be repeatable
const dispatch = (await one(`select id from auth.users where email = 'dispatch@convoyr-demo.app'`)).id
const driverU = (await one(`select id from auth.users where email = 'driver@convoyr-demo.app'`)).id
const bUser = (await one(`select id from auth.users where email = 'b@other.test'`)).id

const counts = await one(`select (select count(*) from trucks)::int trucks, (select count(*) from drivers)::int drivers,
  (select count(*) from loads)::int loads, (select count(*) from invoices)::int invoices,
  (select count(*) from loads where status = 'in_transit')::int in_transit`)
console.log('seed counts', counts)
ok(counts.trucks === 42, '42 trucks seeded')
ok(counts.loads > 50, 'loads seeded')

// Org B with one load
await db.exec(`
  insert into organizations (id, name) values ('00000000-0000-0000-0000-0000000000b2', 'Other Carrier');
  insert into profiles (id, org_id, full_name, role) values ('${bUser}', '00000000-0000-0000-0000-0000000000b2', 'B Dispatcher', 'dispatcher');
  insert into customers (id, org_id, name) values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000b2', 'B Customer');
  insert into loads (org_id, ref, customer_id, equipment, rate_cents) values ('00000000-0000-0000-0000-0000000000b2', 'B-1', '00000000-0000-0000-0000-0000000000c1', 'dry_van', 1000);
`)

await as(dispatch, async () => {
  const r = await one(`select count(*)::int n, count(*) filter (where ref = 'B-1')::int b from loads`)
  ok(r.n === counts.loads && r.b === 0, `org A dispatcher sees ${r.n} loads and none from org B`)
  const ranked = (await db.query(`select r.* from rank_drivers((select id from loads where ref = 'CV-10490')) r`)).rows
  console.log('rank_drivers CV-10490:', ranked.map((d) => `${d.full_name} ${d.miles_away}mi ${d.score}`).join(' | '))
  ok(ranked[0]?.full_name === 'Jordan Kim', 'Jordan Kim ranks first for CV-10490')
  await db.query(`select assign_driver((select id from loads where ref = 'CV-10490'), $1)`, [ranked[0].driver_id])
  const a = await one(`select status, (select full_name from drivers where id = driver_id) d from loads where ref = 'CV-10490'`)
  ok(a.status === 'assigned' && a.d === 'Jordan Kim', 'assign_driver sets driver and status')
  ok(await fails(() => db.query(`select staff_set_status((select id from loads where ref = 'CV-10493'), 'in_transit')`)),
     'cannot move an unassigned load forward without a driver')
  await db.query(`select staff_set_status((select id from loads where ref = 'CV-10490'), 'unassigned')`)
  ok((await one(`select driver_id from loads where ref = 'CV-10490'`)).driver_id === null, 'moving back to unassigned clears driver')
})

const orgALoad = (await one(`select id from loads where ref = 'CV-10490'`)).id
await as(bUser, async () => {
  const r = await one(`select count(*)::int n from loads`)
  ok(r.n === 1, `org B sees only its own ${r.n} load`)
  ok((await one(`select count(*)::int n from trucks`)).n === 0, 'org B sees zero org A trucks')
  // Write attacks: org B knows an org A load id and tries to change it
  const upd = await db.query(`update loads set rate_cents = 1 where id = $1 returning id`, [orgALoad])
  const del = await db.query(`delete from loads where id = $1 returning id`, [orgALoad])
  ok(upd.rows.length === 0 && del.rows.length === 0, 'org B cannot update or delete org A loads')
  ok(await fails(() => db.query(`insert into loads (org_id, ref, customer_id, equipment, rate_cents) values ('00000000-0000-0000-0000-000000000001', 'EVIL-1', '00000000-0000-0000-0000-0000000000c1', 'dry_van', 1)`)),
     'org B cannot insert rows into org A')
  ok(await fails(() => db.query(`select assign_driver($1, (select id from drivers limit 1))`, [orgALoad])),
     'org B cannot assign drivers to org A loads')
  ok(await fails(() => db.query(`insert into storage.objects (bucket_id, name) values ('documents', '00000000-0000-0000-0000-000000000001/x/pod.jpg')`)),
     'org B cannot upload into org A file folder')
  ok(await fails(() => db.query(`update profiles set org_id = '00000000-0000-0000-0000-000000000001' where id = auth.uid() returning id`).then((r) => { if (!r.rows.length) throw new Error('no-op') })),
     'org B cannot move itself into org A')
})
const untouched = await one(`select rate_cents from loads where id = $1`, [orgALoad])
ok(untouched.rate_cents > 1, 'org A load unchanged after the attacks')

await as(null, async () => {
  ok((await one(`select count(*)::int n from loads`)).n === 0, 'signed-out user sees no loads')
})

await as(driverU, async () => {
  const mine = (await db.query(`select ref, status from loads`)).rows
  ok(mine.length === 1 && mine[0].ref === 'CV-10482', `driver sees only own load (${mine.map((m) => m.ref)})`)
  ok((await one(`select count(*)::int n from drivers`)).n === 1, 'driver sees only own driver row')
  const upd = await db.query(`update loads set rate_cents = 1 where ref = 'CV-10482' returning id`)
  ok(upd.rows.length === 0, 'driver cannot edit load columns directly')
  ok(await fails(() => db.query(`select driver_set_status((select id from loads limit 1), 'delivered')`)), 'driver cannot skip steps')
  await db.query(`select driver_set_status((select id from loads limit 1), 'at_delivery')`)
  ok(await fails(() => db.query(`select driver_set_status((select id from loads limit 1), 'delivered')`)), 'delivered needs a POD first')
  await db.query(`insert into documents (load_id, org_id, kind, storage_path, signed_by)
    select id, org_id, 'pod', org_id || '/' || id || '/pod-1.jpg', 'Kendra Moss' from loads limit 1`)
  await db.query(`select driver_set_status((select id from loads limit 1), 'delivered')`)
  ok((await one(`select status from loads`)).status === 'delivered', 'driver completes delivery')
  await db.query(`select driver_ping(33.5, -86.8, 58)`)
  ok(await fails(() => db.query(`select assign_driver((select id from loads limit 1), (select id from drivers limit 1))`)),
     'driver cannot assign loads')
  ok(await fails(() => db.query(`insert into location_pings (org_id, driver_id, lat, lng) values ('00000000-0000-0000-0000-000000000001', (select id from drivers where full_name = 'Tom Alvarez'), 1, 1)`)),
     'driver cannot ping as someone else')
})


// Phase 7: invoice trigger, simulator, public tracking
ok((await one(`select count(*)::int n from invoices i join loads l on l.id = i.load_id where l.ref = 'CV-10482'`)).n === 1,
   'POD upload created an invoice for CV-10482')
ok((await one(`select count(*)::int n from load_events e join loads l on l.id = e.load_id where l.ref = 'CV-10482' and e.message like 'POD received%'`)).n === 1,
   'invoice event logged')
await db.exec(`select reset_demo()`)
const before = await one(`select last_lat, last_lng, drive_minutes_left from drivers where full_name = 'Elena Petrova'`)
const moved = (await one(`select simulate_trucks() n`)).n
const after = await one(`select last_lat, last_lng, drive_minutes_left from drivers where full_name = 'Elena Petrova'`)
ok(moved >= 8 && (before.last_lat !== after.last_lat || before.last_lng !== after.last_lng), `simulator moved ${moved} trucks`)
ok(after.drive_minutes_left === before.drive_minutes_left - 1, 'simulator burns a minute of drive time')
await db.exec(`update loads set eta = now() - interval '1 minute' where ref = 'CV-10489'`)
await db.exec(`select simulate_trucks()`)
ok((await one(`select status from loads where ref = 'CV-10489'`)).status === 'at_delivery', 'simulator moves a finished trip to at_delivery')
const token = (await one(`select tracking_token from loads where ref = 'CV-10482'`)).tracking_token
await as(null, async () => {
  await db.exec(`set role anon`)
  const t = (await one(`select get_tracking($1) t`, [token])).t
  ok(t?.ref === 'CV-10482' && t.position && !('rate_cents' in t) && !JSON.stringify(t).includes('Marcus'),
     'anon tracking shows position but no price or driver')
  ok((await one(`select get_tracking('nope') t`)).t === null, 'bad token returns nothing')
  ok(await fails(() => db.query(`select count(*) from loads`)), 'anon has no table access at all')
})
await as(driverU, async () => {
  const lid = (await one(`select id from loads limit 1`)).id
  await db.query(`select driver_set_status($1, 'at_delivery')`, [lid])
  await db.query(`select driver_note($1, 'Pallet 3 crushed')`, [lid])
  ok((await one(`select count(*)::int n from load_events where message like '%Pallet 3 crushed'`)).n === 1, 'driver can add a note')
})

if (process.env.EXTRA) await import(process.env.EXTRA).then((m) => m.default({ db, one, as, ok, fails }))

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed')
process.exit(failures ? 1 : 0)
