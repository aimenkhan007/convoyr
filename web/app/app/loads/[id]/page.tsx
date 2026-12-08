import Link from 'next/link'
import { notFound } from 'next/navigation'
import { FileText } from 'lucide-react'
import { StatusBadge } from '@/components/StatusBadge'
import { RealtimeRefresh } from '@/components/RealtimeRefresh'
import { getLoad } from '@/lib/queries'
import { nearestCity, milesBetween } from '@/lib/cities'
import {
  EQUIPMENT, ago, dayTime, deliveryOf, displayStatus, hm, initials, isLate, money, num, pickupOf, progress, sortedStops, time,
} from '@/lib/format'
import type { Doc, Invoice, Load, Stop } from '@/lib/types'
import { LoadActions } from './LoadActions'

export async function generateMetadata(props: PageProps<'/app/loads/[id]'>) {
  const load = await getLoad((await props.params).id).catch(() => null)
  return { title: load?.ref ?? 'Load' }
}

function stopTitle(s: Stop) {
  const done = !!s.departed_at || (s.kind === 'delivery' && !!s.arrived_at)
  if (s.kind === 'pickup') return done ? 'Picked up' : s.arrived_at ? 'At pickup' : 'Pickup'
  if (s.kind === 'fuel') return 'Fuel stop'
  return s.departed_at ? 'Delivered' : s.arrived_at ? 'At delivery' : 'Delivery'
}

function stopWhen(s: Stop) {
  if (s.arrived_at) {
    const onTime = !s.window_end || new Date(s.arrived_at) <= new Date(s.window_end)
    return `${dayTime(s.arrived_at)}${s.kind === 'fuel' ? '' : onTime ? ' · on time' : ' · late'}`
  }
  if (s.window_start) return `Appointment ${dayTime(s.window_start, false)}–${time(s.window_end)}`
  return ''
}

function docStatus(kind: Doc['kind'], docs: Doc[], load: Load) {
  const d = docs.filter((x) => x.kind === kind)
  const delivered = ['delivered', 'invoiced'].includes(load.status)
  switch (kind) {
    case 'rate_con':
      return d.length ? { text: d[0].signed_by ? 'Signed by customer' : 'Sent to driver', tone: 'text-emerald-700' }
        : { text: load.status === 'unassigned' ? 'Sent when a driver is assigned' : 'Not sent', tone: 'text-muted' }
    case 'bol':
      return d.length ? { text: 'Uploaded by driver', tone: 'text-emerald-700' } : { text: 'Waiting for pickup', tone: 'text-muted' }
    case 'pod':
      return d.length ? { text: `Signed by ${d[0].signed_by ?? 'receiver'}`, tone: 'text-emerald-700' }
        : delivered ? { text: 'Missing, invoice on hold', tone: 'text-orange-700' } : { text: 'Waiting for delivery', tone: 'text-orange-700' }
    default:
      return d.length ? { text: 'Uploaded', tone: 'text-emerald-700' } : { text: 'Not needed', tone: 'text-muted' }
  }
}

const DOCS: { kind: Doc['kind']; label: string }[] = [
  { kind: 'rate_con', label: 'Rate confirmation' }, { kind: 'bol', label: 'Bill of lading' },
  { kind: 'pod', label: 'Proof of delivery' }, { kind: 'lumper', label: 'Lumper receipt' },
]

export default async function LoadPage(props: PageProps<'/app/loads/[id]'>) {
  const { id } = await props.params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const load = await getLoad(id)
  if (!load) notFound()

  const stops = sortedStops(load)
  const p = pickupOf(load)
  const d = deliveryOf(load)
  const drv = load.driver
  const truck = drv?.truck
  const prog = progress(load)
  const late = isLate(load)
  const docs = load.documents ?? []
  const charges = load.charges ?? []
  const total = charges.reduce((s, c) => s + c.amount_cents, 0) || load.rate_cents
  const invoice = (Array.isArray(load.invoices) ? load.invoices[0] : load.invoices) as Invoice | undefined
  const files = docs.filter((x) => x.url)
  const near = nearestCity(drv?.last_lat ?? null, drv?.last_lng ?? null)
  const milesLeft = drv?.last_lat != null && d?.lat != null
    ? Math.round(milesBetween({ lat: drv.last_lat, lng: drv.last_lng! }, { lat: d.lat, lng: d.lng! }) * 1.15) : null

  // Timeline: stops, with a "Driving" row after the last stop the truck has left
  type Row = { key: string; title: string; sub: string; when: string; state: 'done' | 'now' | 'next' }
  const rows: Row[] = []
  for (const s of stops) {
    const done = !!s.departed_at || (!!s.arrived_at && s.kind === 'delivery')
    rows.push({ key: s.id, title: stopTitle(s), sub: `${s.name} · ${s.address ?? s.city ?? ''}`, when: stopWhen(s),
      state: done ? 'done' : s.arrived_at ? 'now' : 'next' })
  }
  if (load.status === 'in_transit') {
    const idx = rows.findLastIndex((r) => r.state === 'done')
    rows.splice(idx + 1, 0, { key: 'driving', title: `Driving${near ? ` · near ${near}` : ''}`,
      sub: milesLeft != null ? `${milesLeft} mi to destination` : 'On the road', when: `Updated ${ago(drv?.last_ping_at)}`, state: 'now' })
  }

  return (
    <>
      <RealtimeRefresh channel={`load-${load.id}`} tables={['loads', 'load_events', 'documents', 'stops', 'invoices']} />
      <p className="mb-3 text-sm">
        <Link href="/app/dispatch" className="text-brand-blue">Dispatch board</Link> <span className="text-muted">/ {load.ref}</span>
      </p>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex flex-wrap items-center gap-3 font-display text-3xl font-bold tracking-tight lg:text-4xl">
            {p?.city} → {d?.city} <StatusBadge status={displayStatus(load)} className="text-sm" />
          </h1>
          <p className="mt-1 text-muted">
            {load.ref} · {load.customer?.name} · {EQUIPMENT[load.equipment]} · {num(load.weight_lb)} lb · {num(load.miles)} mi
          </p>
        </div>
        <LoadActions token={load.tracking_token} driver={drv?.full_name ?? null} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          <section className="card p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold">Route &amp; progress</h2>
              <p className="text-sm text-muted">
                <b className="text-ink">{num(Math.round(prog * (load.miles ?? 0)))} of {num(load.miles)} mi</b>
                {load.eta && ` · ETA ${dayTime(load.eta, false)}`}
                {['in_transit', 'at_pickup', 'assigned'].includes(load.status) && (late ? ' · late' : ' · on time')}
              </p>
            </div>
            <div className="mt-4 h-2 rounded-full bg-line">
              <div className="h-2 rounded-full bg-brand-blue transition-all" style={{ width: `${prog * 100}%` }} />
            </div>
            <ol className="relative mt-6 space-y-6 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-0.5 before:bg-line">
              {rows.map((r) => (
                <li key={r.key} className="relative flex gap-4">
                  <span className={`z-10 mt-1 size-4 shrink-0 rounded-full border-[3px] ${
                    r.state === 'done' ? 'border-emerald-500 bg-emerald-500' : r.state === 'now' ? 'border-brand-blue bg-white' : 'border-slate-300 bg-white'}`} />
                  <div>
                    <p className="font-semibold">{r.title}</p>
                    <p className="text-sm text-muted">{r.sub}</p>
                    {r.when && <p className="text-sm font-medium">{r.when}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="card p-6">
            <h2 className="mb-4 text-lg font-semibold">Documents</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {DOCS.map(({ kind, label }) => {
                const s = docStatus(kind, docs, load)
                const file = docs.find((x) => x.kind === kind && x.url)
                const inner = (
                  <>
                    <FileText className="size-7 shrink-0 text-ink" strokeWidth={1.5} />
                    <span>
                      <span className="block font-semibold">{label}</span>
                      <span className={`block text-sm ${s.tone}`}>{s.text}</span>
                    </span>
                  </>
                )
                return file ? (
                  <a key={kind} href={file.url!} target="_blank" className="flex items-center gap-3 rounded-xl border border-line p-4 hover:bg-canvas">{inner}</a>
                ) : (
                  <div key={kind} className="flex items-center gap-3 rounded-xl border border-line p-4">{inner}</div>
                )
              })}
            </div>
            {files.length > 0 && (
              <div className="mt-5">
                <p className="label mb-2">Uploaded from the driver app</p>
                <div className="flex flex-wrap gap-3">
                  {files.map((f) => (
                    <a key={f.id} href={f.url!} target="_blank" className="group block w-28">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={f.url!} alt={f.kind} className="h-24 w-28 rounded-lg border border-line bg-canvas object-cover group-hover:opacity-90" />
                      <span className="mt-1 block text-xs text-muted">{f.kind === 'pod' ? 'Signature' : 'Photo'} · {time(f.created_at)}</span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="card p-6">
            <h2 className="mb-2 text-lg font-semibold">Activity</h2>
            <ul>
              {(load.load_events ?? []).map((e) => (
                <li key={e.id} className="flex gap-6 border-t border-line py-3.5 first:border-0">
                  <span className="w-36 shrink-0 text-muted">{dayTime(e.created_at)}</span>
                  <span>{e.message}</span>
                </li>
              ))}
              {!load.load_events?.length && <li className="text-sm text-muted">No activity yet.</li>}
            </ul>
          </section>
        </div>

        <div className="space-y-6">
          <section className="card p-6">
            <h2 className="mb-4 text-lg font-semibold">Driver &amp; truck</h2>
            {drv ? (
              <>
                <div className="flex items-center gap-4">
                  <span className="flex size-14 items-center justify-center rounded-full bg-navy text-lg font-bold text-white">{initials(drv.full_name)}</span>
                  <div>
                    <p className="text-lg font-semibold">{drv.full_name}</p>
                    <p className="text-muted">Truck {truck?.unit_number ?? '—'}{truck?.trailer_number && ` · Trailer ${truck.trailer_number}`}</p>
                  </div>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  {[
                    ['Speed', load.status === 'in_transit' ? `${drv.last_speed_mph ?? 0} mph` : 'Parked'],
                    ['Drive time left', hm(drv.drive_minutes_left)],
                    ['Last ping', ago(drv.last_ping_at)],
                    ['Fuel', truck?.fuel_pct != null ? `${truck.fuel_pct}%` : '—'],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-xl bg-canvas p-3">
                      <p className="text-sm text-muted">{k}</p>
                      <p className="text-lg font-bold">{v}</p>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="text-sm text-muted">
                No driver yet. <Link href={`/app/dispatch?load=${load.id}`} className="font-semibold text-brand-blue">Pick one on the dispatch board</Link>
              </div>
            )}
          </section>

          <section className="card p-6">
            <h2 className="mb-3 text-lg font-semibold">Charges</h2>
            <ul className="space-y-2">
              {charges.map((c) => (
                <li key={c.id} className="flex justify-between">
                  <span>{c.label === 'Linehaul' ? `Linehaul (${num(load.miles)} mi)` : c.label}</span>
                  <span className="font-semibold">{money(c.amount_cents, true)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex justify-between border-t border-line pt-3 text-lg font-bold">
              <span>Total</span><span>{money(total, true)}</span>
            </div>
            <div className="mt-1 flex justify-between text-sm text-muted">
              <span>Driver pay (32%)</span><span>{money(Math.round(total * 0.32), true)}</span>
            </div>
            {invoice ? (
              <Link href="/app/billing" className="btn btn-outline mt-5 w-full">
                Invoice {invoice.number} · {invoice.status === 'paid' ? 'Paid' : 'Sent'}
              </Link>
            ) : (
              <p className="mt-5 rounded-xl bg-amber/15 px-4 py-3 text-center text-sm font-semibold text-amber-900">
                The invoice is created automatically when the POD arrives
              </p>
            )}
          </section>
        </div>
      </div>
    </>
  )
}
