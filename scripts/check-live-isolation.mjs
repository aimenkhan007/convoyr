// Proves tenant isolation on the deployed Supabase project, not just locally.
// Creates a throwaway second company ("Rival Freight") with its own dispatcher, signs in as
// them with the public key (exactly what a browser has) and attacks the demo company's data.
// Everything it creates is deleted at the end. Usage: node scripts/check-live-isolation.mjs
import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomBytes, randomUUID } from 'node:crypto'
const env = Object.fromEntries(readFileSync(join(import.meta.dirname, '..', '.env.local'), 'utf8').split('\n')
  .filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]))
const opts = { auth: { persistSession: false } }
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, opts)
const mk = () => createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, opts)
const DEMO_ORG = '00000000-0000-0000-0000-000000000001'
let failed = 0
const check = (ok, msg) => { console.log(ok ? 'PASS' : 'FAIL', msg); if (!ok) failed++ }

// Baseline: what the real demo company owns
const { count: demoLoads } = await admin.from('loads').select('*', { count: 'exact', head: true }).eq('org_id', DEMO_ORG)
const { data: target } = await admin.from('loads').select('id, ref, rate_cents').eq('org_id', DEMO_ORG).limit(1).single()
const { data: someDriver } = await admin.from('drivers').select('id').eq('org_id', DEMO_ORG).limit(1).single()

// Throwaway rival company + dispatcher
const rivalOrg = randomUUID()
const email = `rival-${Date.now()}@convoyr-test.invalid`
const password = randomBytes(18).toString('base64url')
const { data: created, error: ce } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
if (ce) throw ce
const uid = created.user.id
try {
  await admin.from('organizations').insert({ id: rivalOrg, name: 'Rival Freight (test)' }).throwOnError()
  await admin.from('profiles').insert({ id: uid, org_id: rivalOrg, full_name: 'Rival Dispatcher', role: 'dispatcher' }).throwOnError()

  const rival = mk()
  check(!(await rival.auth.signInWithPassword({ email, password })).error, 'rival dispatcher signs in')

  for (const t of ['loads', 'drivers', 'trucks', 'customers', 'invoices', 'documents', 'location_pings', 'load_events', 'stops']) {
    const { data, error } = await rival.from(t).select('id').limit(1000)
    check(!error && data.length === 0, `reads 0 rows from ${t}`)
  }
  const { data: byId } = await rival.from('loads').select('*').eq('id', target.id)
  check(byId?.length === 0, `cannot read ${target.ref} even knowing its id`)

  const { data: upd } = await rival.from('loads').update({ rate_cents: 1 }).eq('id', target.id).select()
  check((upd ?? []).length === 0, `cannot change the rate on ${target.ref}`)
  const { data: del } = await rival.from('loads').delete().eq('id', target.id).select()
  check((del ?? []).length === 0, `cannot delete ${target.ref}`)
  const ins = await rival.from('loads').insert({ org_id: DEMO_ORG, ref: 'EVIL-1', equipment: 'dry_van', rate_cents: 1 })
  check(!!ins.error, 'cannot insert a load into the demo company')
  const asg = await rival.rpc('assign_driver', { p_load: target.id, p_driver: someDriver.id })
  check(!!asg.error, 'cannot assign a driver to a demo company load')
  const mv = await rival.from('profiles').update({ org_id: DEMO_ORG }).eq('id', uid).select()
  check(!!mv.error || (mv.data ?? []).length === 0, 'cannot move itself into the demo company')

  const up = await rival.storage.from('documents').upload(`${DEMO_ORG}/${target.id}/evil.png`, Buffer.from('x'), { contentType: 'image/png' })
  check(!!up.error, 'cannot upload into the demo company files')
  const { data: files } = await rival.storage.from('documents').list(DEMO_ORG)
  check((files ?? []).length === 0, 'cannot list the demo company files')
  const anon = await mk().from('loads').select('id').limit(1)
  check(!!anon.error || anon.data.length === 0, 'signed-out visitor reads nothing')

  const { data: after } = await admin.from('loads').select('rate_cents').eq('id', target.id).single()
  const { count: demoAfter } = await admin.from('loads').select('*', { count: 'exact', head: true }).eq('org_id', DEMO_ORG)
  check(after.rate_cents === target.rate_cents && demoAfter === demoLoads, `demo company data unchanged (${demoAfter} loads)`)
} finally {
  await admin.from('profiles').delete().eq('id', uid)
  await admin.from('organizations').delete().eq('id', rivalOrg)
  await admin.auth.admin.deleteUser(uid)
  console.log('cleaned up the test company and user')
}
console.log(failed ? `\n${failed} check(s) failed` : '\nAll live isolation checks passed')
process.exit(failed ? 1 : 0)
