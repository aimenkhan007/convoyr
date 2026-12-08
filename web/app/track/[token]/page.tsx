import { notFound } from 'next/navigation'
import { createClient } from '@supabase/supabase-js'
import { Logo } from '@/components/Logo'
import { SUPABASE_KEY, SUPABASE_URL } from '@/lib/env'
import { nearestCity } from '@/lib/cities'
import { EQUIPMENT, ago, dayTime, num, time } from '@/lib/format'
import type { Equipment, LoadStatus } from '@/lib/types'
import { AutoRefresh, TrackMapLazy } from './AutoRefresh'

type Place = { city: string; lat: number; lng: number; window_start: string | null; window_end?: string | null
  arrived_at: string | null; departed_at: string | null }
type Tracking = {
  ref: string; status: LoadStatus; eta: string | null; carrier: string; customer: string; equipment: Equipment; miles: number
  origin: Place; destination: Place; position: { lat: number; lng: number; at: string } | null; pod: boolean
}

const STEPS: { key: string; label: string; done: (s: LoadStatus) => boolean }[] = [
  { key: 'booked', label: 'Booked', done: () => true },
  { key: 'picked', label: 'Picked up', done: (s) => ['in_transit', 'at_delivery', 'delivered', 'invoiced'].includes(s) },
  { key: 'arrived', label: 'At delivery', done: (s) => ['at_delivery', 'delivered', 'invoiced'].includes(s) },
  { key: 'delivered', label: 'Delivered', done: (s) => ['delivered', 'invoiced'].includes(s) },
]

const HEADLINE: Record<LoadStatus, string> = {
  unassigned: 'Booked, waiting for a truck', assigned: 'A truck is on the way to pickup', at_pickup: 'Loading at pickup',
  in_transit: 'On the way', at_delivery: 'Arrived at delivery', delivered: 'Delivered', invoiced: 'Delivered',
}

async function getTracking(token: string) {
  if (!SUPABASE_URL || !/^[a-f0-9]{24,64}$/.test(token)) return null
  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } })
  const { data } = await supabase.rpc('get_tracking', { p_token: token })
  return data as Tracking | null
}

export const metadata = { title: 'Shipment tracking', robots: { index: false } }

export default async function TrackPage(props: PageProps<'/track/[token]'>) {
  const { token } = await props.params
  const t = await getTracking(token)
  if (!t) notFound()

  const done = ['delivered', 'invoiced'].includes(t.status)
  const late = !done && t.eta && t.destination.window_end && new Date(t.eta) > new Date(t.destination.window_end)
  const near = t.position ? nearestCity(t.position.lat, t.position.lng) : null

  return (
    <main className="min-h-screen bg-canvas">
      <AutoRefresh />
      <header className="bg-navy">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
          <Logo />
          <span className="text-sm text-slate-300">{t.carrier}</span>
        </div>
      </header>
      <div className="mx-auto max-w-3xl space-y-5 px-5 py-8">
        <div>
          <p className="text-sm font-medium text-muted">Shipment {t.ref} for {t.customer}</p>
          <h1 className="font-display text-3xl font-bold sm:text-4xl">{HEADLINE[t.status]}</h1>
          <p className="mt-2 text-lg">
            {done
              ? `Delivered ${dayTime(t.destination.arrived_at, false)}${t.pod ? ', signed proof of delivery on file' : ''}.`
              : t.eta ? <>Estimated arrival <b>{dayTime(t.eta, false)}</b>{late ? <span className="text-orange-700"> · running late</span> : ''}</> : 'Arrival time is set when the truck leaves pickup.'}
          </p>
        </div>

        <ol className="card grid grid-cols-4 gap-2 p-5">
          {STEPS.map((s) => {
            const ok = s.done(t.status)
            return (
              <li key={s.key} className="text-center">
                <span className={`mx-auto block h-2 rounded-full ${ok ? 'bg-brand-blue' : 'bg-line'}`} />
                <span className={`mt-2 block text-sm ${ok ? 'font-semibold' : 'text-muted'}`}>{s.label}</span>
              </li>
            )
          })}
        </ol>

        <section className="card p-4">
          <TrackMapLazy origin={t.origin} destination={t.destination} truck={t.position} />
          {t.position && (
            <p className="mt-3 text-sm text-muted">
              Last seen {near ? `near ${near}` : ''} · updated {ago(t.position.at)}. This page refreshes every minute.
            </p>
          )}
        </section>

        <section className="card grid gap-4 p-5 sm:grid-cols-2">
          <div>
            <p className="label">From</p>
            <p className="text-lg font-semibold">{t.origin.city}</p>
            <p className="text-sm text-muted">
              {t.origin.departed_at ? `Picked up ${dayTime(t.origin.departed_at, false)}` : `Pickup ${dayTime(t.origin.window_start, false)}`}
            </p>
          </div>
          <div>
            <p className="label">To</p>
            <p className="text-lg font-semibold">{t.destination.city}</p>
            <p className="text-sm text-muted">
              {t.destination.window_start ? `Appointment ${dayTime(t.destination.window_start, false)}–${time(t.destination.window_end)}` : ''}
            </p>
          </div>
          <p className="text-sm text-muted sm:col-span-2">{EQUIPMENT[t.equipment]} · {num(t.miles)} mi</p>
        </section>

        <p className="text-center text-xs text-muted">
          Tracking by Convoyr, a portfolio demo with fictional companies and loads.
        </p>
      </div>
    </main>
  )
}
