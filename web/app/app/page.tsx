import Link from 'next/link'
import { ArrowRight, Plus } from 'lucide-react'
import { KpiCard } from '@/components/KpiCard'
import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { FleetMapLazy } from '@/components/FleetMapLazy'
import { MapLegend } from '@/components/MapLegend'
import { RealtimeRefresh } from '@/components/RealtimeRefresh'
import { fleetPoints, getDrivers, getLoads, getTrucks } from '@/lib/queries'
import {
  dayLabel, dayTime, deliveryOf, displayStatus, hasPod, hm, isActive, isLate, lane, lateBy, longDate, money, nowMs, pickupOf, time,
} from '@/lib/format'

export const metadata = { title: 'Operations overview' }

export default async function Overview() {
  const [loads, drivers, trucks] = await Promise.all([getLoads(), getDrivers(), getTrucks()])
  const now = nowMs()
  const day = 86400000

  const active = loads.filter((l) => isActive(l.status))
  const inTransit = active.filter((l) => l.status === 'in_transit').length

  const done30 = loads.filter((l) => {
    const d = deliveryOf(l)
    return ['delivered', 'invoiced'].includes(l.status) && d?.arrived_at && now - new Date(d.arrived_at).getTime() < 30 * day
  })
  const onTime = done30.filter((l) => {
    const d = deliveryOf(l)!
    return !d.window_end || new Date(d.arrived_at!) <= new Date(d.window_end)
  }).length
  const revenue = done30.reduce((s, l) => s + l.rate_cents, 0)

  const busyDrivers = new Set(active.map((l) => l.driver_id))
  const readyDrivers = drivers.filter((d) => d.truck_id && !busyDrivers.has(d.id))

  const attention: { tone: string; title: string; body: string; href?: string }[] = []
  for (const l of active.filter(isLate)) {
    const h = lateBy(l)
    attention.push({ tone: 'bg-orange-700', href: `/app/loads/${l.id}`,
      title: `${l.ref} running ${h >= 90 ? `${Math.round(h / 60)}h` : `${h} min`} late`,
      body: `ETA ${dayTime(l.eta, false)}, window closes ${time(deliveryOf(l)?.window_end)}. ${l.customer?.name} not yet notified.` })
  }
  for (const d of drivers.filter((d) => busyDrivers.has(d.id) && d.drive_minutes_left < 60)) {
    const l = active.find((x) => x.driver_id === d.id)
    const [first, ...rest] = d.full_name.split(' ')
    attention.push({ tone: 'bg-amber', href: l ? `/app/loads/${l.id}` : undefined,
      title: `${first[0]}. ${rest.join(' ')}: ${hm(d.drive_minutes_left)} drive time left`,
      body: `Plan a relay or a stop before ${deliveryOf(l ?? { stops: [] })?.city ?? 'delivery'}.` })
  }
  for (const l of loads.filter((l) => l.status === 'delivered' && !hasPod(l))) {
    attention.push({ tone: 'bg-amber', href: `/app/loads/${l.id}`, title: `POD missing on ${l.ref}`,
      body: `Delivered ${dayLabel(deliveryOf(l)?.arrived_at ?? l.created_at)}, invoice is on hold.` })
  }
  for (const t of trucks.filter((t) => t.next_service_mi && t.odometer_mi != null && t.next_service_mi - t.odometer_mi <= 600)) {
    attention.push({ tone: 'bg-brand-blue', href: '/app/fleet', title: `Truck ${t.unit_number} service due`,
      body: `${t.service_note ?? 'Scheduled service'} in ${t.next_service_mi! - t.odometer_mi!} miles.` })
  }

  const order = ['in_transit', 'at_delivery', 'at_pickup', 'assigned', 'delivered', 'unassigned']
  const today = loads
    .filter((l) => {
      if (isActive(l.status)) return true
      if (l.status === 'delivered') return now - new Date(deliveryOf(l)?.arrived_at ?? 0).getTime() < day
      if (l.status === 'unassigned') return new Date(pickupOf(l)?.window_start ?? 0).getTime() - now < 2 * day
      return false
    })
    .sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || a.ref.localeCompare(b.ref))

  const points = fleetPoints(drivers, loads)

  return (
    <>
      <RealtimeRefresh channel="overview" tables={['loads', 'load_events']} />
      <PageHeader eyebrow={longDate()} title="Operations overview">
        <form action="/app/loads" className="hidden sm:block">
          <input name="q" className="input w-72" placeholder="Search loads, drivers, cities..." />
        </form>
        <Link href="/app/loads/new" className="btn btn-amber"><Plus className="size-4" /> New load</Link>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Active loads" value={String(active.length)} sub={`${inTransit} in transit right now`} />
        <KpiCard label="On-time delivery" value={done30.length ? `${((onTime / done30.length) * 100).toFixed(1)}%` : '—'} sub="Last 30 days" />
        <KpiCard label="Revenue, last 30 days" value={money(revenue)} sub={`${done30.length} loads delivered`} />
        <KpiCard label="Trucks ready" value={`${readyDrivers.length} of ${trucks.length}`} sub="Truck and driver free now" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_420px]">
        <section className="card p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Live fleet</h2>
            <MapLegend points={points} />
          </div>
          <FleetMapLazy points={points} highlight="CV-10482" />
        </section>

        <section className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Needs attention</h2>
            <span className="rounded-full bg-orange-50 px-2.5 py-0.5 text-sm font-semibold text-orange-700">{attention.length} open</span>
          </div>
          <ul className="space-y-3">
            {attention.slice(0, 6).map((a) => (
              <li key={a.title}>
                <Link href={a.href ?? '#'} className="flex gap-3 rounded-xl border border-line bg-canvas/60 p-4 hover:bg-canvas">
                  <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${a.tone}`} />
                  <span>
                    <span className="block font-semibold">{a.title}</span>
                    <span className="block text-sm text-muted">{a.body}</span>
                  </span>
                </Link>
              </li>
            ))}
            {!attention.length && <li className="text-sm text-muted">Nothing needs you right now.</li>}
          </ul>
        </section>
      </div>

      <section className="card mt-6 p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Today&apos;s loads</h2>
          <Link href="/app/dispatch" className="inline-flex items-center gap-1 font-semibold text-brand-blue">
            Open dispatch board <ArrowRight className="size-4" />
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left">
            <thead>
              <tr className="label border-b border-line">
                <th className="px-3 py-3">Load</th><th className="px-3">Customer</th><th className="px-3">Lane</th>
                <th className="px-3">Driver</th><th className="px-3">ETA</th><th className="px-3">Status</th><th className="px-3 text-right">Rate</th>
              </tr>
            </thead>
            <tbody>
              {today.map((l) => (
                <tr key={l.id} className="border-b border-line last:border-0">
                  <td className="px-3 py-3.5"><Link href={`/app/loads/${l.id}`} className="font-semibold text-brand-blue">{l.ref}</Link></td>
                  <td className="px-3">{l.customer?.name}</td>
                  <td className="px-3 text-muted">{lane(l)}</td>
                  <td className="px-3">{l.driver?.full_name ?? '—'}</td>
                  <td className="px-3 whitespace-nowrap">
                    {l.status === 'unassigned' || l.status === 'assigned'
                      ? `Pickup ${dayTime(pickupOf(l)?.window_start)}`
                      : l.status === 'delivered' ? `Delivered ${time(deliveryOf(l)?.arrived_at)}` : dayTime(l.eta)}
                  </td>
                  <td className="px-3"><StatusBadge status={displayStatus(l)} /></td>
                  <td className="px-3 text-right font-semibold">{money(l.rate_cents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}
