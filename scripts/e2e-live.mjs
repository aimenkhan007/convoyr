// End-to-end check against the deployed Supabase project, doing what the driver app does:
// driver arrives, uploads a photo and a signed POD, completes delivery; then the dispatcher
// sees the invoice and opens the files. Run reset_demo afterwards: node scripts/create-demo-users.mjs
import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
const env = Object.fromEntries(readFileSync(join(import.meta.dirname, '..', '.env.local'), 'utf8').split('\n')
  .filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]))
const mk = () => createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } })
let failed = 0
const check = (ok, msg) => { console.log(ok ? 'PASS' : 'FAIL', msg); if (!ok) failed++ }

const drv = mk()
check(!(await drv.auth.signInWithPassword({ email: env.DEMO_DRIVER_EMAIL, password: env.DEMO_DRIVER_PASSWORD })).error, 'driver login')
const { data: loads } = await drv.from('loads').select('id, org_id, ref, status').in('status', ['assigned', 'at_pickup', 'in_transit', 'at_delivery'])
check(loads?.length === 1, `driver sees one current load (${loads?.map((l) => l.ref)})`)
const load = loads[0]
for (const next of ['at_pickup', 'in_transit', 'at_delivery']) {
  const order = ['assigned', 'at_pickup', 'in_transit', 'at_delivery']
  if (order.indexOf(load.status) < order.indexOf(next)) {
    const r = await drv.rpc('driver_set_status', { p_load: load.id, p_status: next })
    check(!r.error, `status ${next} ${r.error?.message ?? ''}`)
    load.status = next
  }
}
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
for (const [kind, signed] of [['photo', null], ['pod', 'Kendra Moss']]) {
  const path = `${load.org_id}/${load.id}/${kind}-${Date.now()}.png`
  const up = await drv.storage.from('documents').upload(path, png, { contentType: 'image/png' })
  check(!up.error, `upload ${kind} ${up.error?.message ?? ''}`)
  const ins = await drv.from('documents').insert({ load_id: load.id, org_id: load.org_id, kind, storage_path: path, signed_by: signed })
  check(!ins.error, `record ${kind} ${ins.error?.message ?? ''}`)
}
const bad = await drv.storage.from('documents').upload('00000000-0000-0000-0000-0000000000ff/x/photo.png', png, { contentType: 'image/png' })
check(!!bad.error, 'driver cannot upload into another carrier folder')
const done = await drv.rpc('driver_set_status', { p_load: load.id, p_status: 'delivered' })
check(!done.error, `delivered ${done.error?.message ?? ''}`)

const disp = mk()
await disp.auth.signInWithPassword({ email: env.DEMO_DISPATCH_EMAIL, password: env.DEMO_DISPATCH_PASSWORD })
const { data: inv } = await disp.from('invoices').select('number, total_cents').eq('load_id', load.id).maybeSingle()
check(!!inv, `invoice created: ${inv?.number} for $${(inv?.total_cents ?? 0) / 100}`)
const { data: docs } = await disp.from('documents').select('storage_path').eq('load_id', load.id).not('storage_path', 'like', '%-seed.%')
const { data: urls } = await disp.storage.from('documents').createSignedUrls(docs.map((d) => d.storage_path), 3600)
const res = await fetch(urls?.[0]?.signedUrl ?? 'http://invalid')
check(res.ok, `dispatcher opens uploaded file via signed URL (${res.status})`)
process.exit(failed ? 1 : 0)
