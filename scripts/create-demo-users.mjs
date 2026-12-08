// Creates (or updates) the two demo logins, then runs reset_demo() so they are linked to the demo org.
// Reads convoyr/.env.local. Usage: node scripts/create-demo-users.mjs
import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const env = Object.fromEntries(
  readFileSync(join(import.meta.dirname, '..', '.env.local'), 'utf8')
    .split('\n').filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]),
)
for (const k of ['NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'DEMO_DISPATCH_PASSWORD', 'DEMO_DRIVER_PASSWORD']) {
  if (!env[k]) { console.error(`Missing ${k} in .env.local`); process.exit(1) }
}
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const users = [
  [env.DEMO_DISPATCH_EMAIL || 'dispatch@convoyr-demo.app', env.DEMO_DISPATCH_PASSWORD],
  [env.DEMO_DRIVER_EMAIL || 'driver@convoyr-demo.app', env.DEMO_DRIVER_PASSWORD],
]
const { data: list, error: listErr } = await admin.auth.admin.listUsers({ perPage: 1000 })
if (listErr) { console.error(listErr.message); process.exit(1) }

for (const [email, password] of users) {
  const existing = list.users.find((u) => u.email === email)
  const { error } = existing
    ? await admin.auth.admin.updateUserById(existing.id, { password, email_confirm: true })
    : await admin.auth.admin.createUser({ email, password, email_confirm: true })
  if (error) { console.error(`${email}: ${error.message}`); process.exit(1) }
  console.log(`${existing ? 'updated' : 'created'} ${email}`)
}

const { error } = await admin.rpc('reset_demo')
if (error) { console.error(`reset_demo: ${error.message}`); process.exit(1) }
const { count } = await admin.from('loads').select('id', { count: 'exact', head: true })
const { data: profiles } = await admin.from('profiles').select('full_name, role')
console.log(`reset_demo done: ${count} loads, profiles: ${profiles?.map((p) => `${p.full_name} (${p.role})`).join(', ')}`)
