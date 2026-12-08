'use server'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getMe } from '@/lib/queries'
import { CITIES, milesBetween } from '@/lib/cities'

export type FormState = { error?: string }

export async function createLoad(_: FormState, form: FormData): Promise<FormState> {
  const me = await getMe()
  if (!me) redirect('/login')
  const get = (k: string) => String(form.get(k) ?? '').trim()
  const from = CITIES.find((c) => c.city === get('from'))
  const to = CITIES.find((c) => c.city === get('to'))
  const customer = get('customer')
  const equipment = get('equipment')
  const rate = Math.round(Number(get('rate')) * 100)
  const weight = Number(get('weight')) || null
  const pickup = new Date(get('pickup'))
  if (!from || !to || from === to) return { error: 'Pick two different cities.' }
  if (!customer) return { error: 'Pick a customer.' }
  if (!['dry_van', 'reefer', 'flatbed'].includes(equipment)) return { error: 'Pick the equipment.' }
  if (!(rate > 0) || rate > 5_000_000) return { error: 'Enter a rate between $1 and $50,000.' }
  if (Number.isNaN(pickup.getTime())) return { error: 'Enter the pickup time.' }

  const supabase = await createClient()
  const miles = Math.round(milesBetween(from, to) * 1.18)
  const { data: last } = await supabase.from('loads').select('ref').order('ref', { ascending: false }).limit(1).maybeSingle()
  const ref = `CV-${(Number(last?.ref?.replace('CV-', '')) || 10500) + 1}`
  const eta = new Date(pickup.getTime() + (miles / 50 + 2) * 3600000)

  const { data: load, error } = await supabase.from('loads').insert({
    org_id: me.org_id, ref, customer_id: customer, equipment, weight_lb: weight, miles, rate_cents: rate, eta: eta.toISOString(),
  }).select('id').single()
  if (error || !load) return { error: error?.message ?? 'Could not save the load.' }

  const stop = (seq: number, kind: string, c: typeof from, start: Date) => ({
    load_id: load.id, org_id: me.org_id, seq, kind, name: kind === 'pickup' ? 'Shipper' : 'Receiver', city: c.city,
    address: c.city, lat: c.lat, lng: c.lng, window_start: start.toISOString(),
    window_end: new Date(start.getTime() + 2 * 3600000).toISOString(),
  })
  const linehaul = Math.round(rate * 0.86)
  const results = await Promise.all([
    supabase.from('stops').insert([stop(1, 'pickup', from, pickup), stop(2, 'delivery', to, eta)]),
    supabase.from('charges').insert([
      { load_id: load.id, org_id: me.org_id, label: 'Linehaul', amount_cents: linehaul },
      { load_id: load.id, org_id: me.org_id, label: 'Fuel surcharge', amount_cents: rate - linehaul },
    ]),
    supabase.from('load_events').insert({ load_id: load.id, org_id: me.org_id, actor_id: me.id, message: `Load booked by ${me.full_name}` }),
  ])
  const failed = results.find((r) => r.error)
  if (failed) return { error: failed.error!.message }
  redirect(`/app/dispatch?load=${load.id}`)
}
