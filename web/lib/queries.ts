import 'server-only'
import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import { isConfigured } from '@/lib/env'
import { deliveryOf, isActive, isLate, pickupOf } from '@/lib/format'
import type { Driver, Load, Truck } from '@/lib/types'

export const LOAD_LIST =
  'id, ref, status, equipment, weight_lb, miles, rate_cents, eta, tracking_token, created_at, driver_id, ' +
  'customer:customers(name), driver:drivers(id, full_name, last_lat, last_lng, last_speed_mph, last_ping_at, drive_minutes_left), ' +
  'stops(*), documents(id, kind)'

export const getMe = cache(async () => {
  if (!isConfigured) return null
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const uid = data?.claims?.sub
  if (!uid) return null
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, full_name, role, org_id, org:organizations(name)')
    .eq('id', uid)
    .maybeSingle()
  return profile as unknown as
    | { id: string; full_name: string; role: 'owner' | 'dispatcher' | 'driver'; org_id: string; org: { name: string } | null }
    | null
})

export async function getLoads(opts: { statuses?: string[]; q?: string; limit?: number } = {}) {
  const supabase = await createClient()
  let query = supabase.from('loads').select(LOAD_LIST).order('created_at', { ascending: false })
  if (opts.statuses?.length) query = query.in('status', opts.statuses)
  if (opts.limit) query = query.limit(opts.limit)
  const { data, error } = await query
  if (error) throw new Error(error.message)
  let loads = (data ?? []) as unknown as Load[]
  if (opts.q) {
    const q = opts.q.toLowerCase()
    loads = loads.filter((l) =>
      [l.ref, l.customer?.name, l.driver?.full_name, pickupOf(l)?.city, deliveryOf(l)?.city]
        .some((v) => v?.toLowerCase().includes(q)))
  }
  return loads
}

export async function getLoad(id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('loads')
    .select(
      '*, customer:customers(name, billing_email), driver:drivers(*, truck:trucks(*)), stops(*), ' +
      'documents(id, kind, storage_path, signed_by, created_at), charges(id, label, amount_cents), ' +
      'load_events(id, message, created_at), invoices(id, number, total_cents, status, issued_at, paid_at)')
    .eq('id', id)
    .order('seq', { referencedTable: 'stops' })
    .order('created_at', { referencedTable: 'load_events', ascending: false })
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) return null
  const load = data as unknown as Load

  // Signed links (60 minutes) for files that really exist in Storage
  const real = (load.documents ?? []).filter((d) => !d.storage_path.includes('-seed.'))
  if (real.length) {
    const { data: signed } = await supabase.storage
      .from('documents')
      .createSignedUrls(real.map((d) => d.storage_path), 3600)
    for (const d of load.documents ?? []) {
      d.url = signed?.find((s) => s.path === d.storage_path)?.signedUrl ?? null
    }
  }
  return load
}

export async function getDrivers() {
  const supabase = await createClient()
  const { data, error } = await supabase.from('drivers').select('*, truck:trucks(*)').order('full_name')
  if (error) throw new Error(error.message)
  return (data ?? []) as unknown as Driver[]
}

export async function getTrucks() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('trucks')
    .select('*, drivers(id, full_name)')
    .order('unit_number')
  if (error) throw new Error(error.message)
  return (data ?? []) as unknown as (Truck & { drivers: { id: string; full_name: string }[] })[]
}

export async function getInvoices() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('invoices')
    .select('*, load:loads(id, ref, customer:customers(name))')
    .order('issued_at', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as unknown as {
    id: string; number: string; total_cents: number; status: 'sent' | 'paid'; issued_at: string; paid_at: string | null
    load: { id: string; ref: string; customer: { name: string } | null } | null
  }[]
}

export type FleetPoint = {
  id: string; name: string; unit: string | null; lat: number; lng: number; speed: number | null
  state: 'moving' | 'late' | 'stopped' | 'idle'; loadRef: string | null; loadId: string | null
  from: [number, number] | null; to: [number, number] | null; lastPing: string | null
}

/** One marker per driver with a position, coloured by what their load is doing. */
export function fleetPoints(drivers: Driver[], loads: Load[]): FleetPoint[] {
  return drivers
    .filter((d) => d.last_lat != null && d.last_lng != null)
    .map((d) => {
      const l = loads.find((x) => x.driver_id === d.id && isActive(x.status))
      const p = l && pickupOf(l)
      const del = l && deliveryOf(l)
      const state: FleetPoint['state'] = !l ? 'idle' : isLate(l) ? 'late' : l.status === 'in_transit' ? 'moving' : 'stopped'
      return {
        id: d.id, name: d.full_name, unit: d.truck?.unit_number ?? null,
        lat: d.last_lat!, lng: d.last_lng!, speed: d.last_speed_mph, state,
        loadRef: l?.ref ?? null, loadId: l?.id ?? null, lastPing: d.last_ping_at,
        from: p?.lng != null && p.lat != null && l?.status === 'in_transit' ? [p.lng, p.lat] : null,
        to: del?.lng != null && del.lat != null && l?.status === 'in_transit' ? [del.lng, del.lat] : null,
      }
    })
}
