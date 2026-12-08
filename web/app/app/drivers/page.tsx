import Link from 'next/link'
import { PageHeader } from '@/components/PageHeader'
import { getDrivers, getLoads } from '@/lib/queries'
import { EQUIPMENT, ago, hm, initials } from '@/lib/format'
import { nearestCity } from '@/lib/cities'

export const metadata = { title: 'Drivers' }

export default async function DriversPage() {
  const [drivers, loads] = await Promise.all([getDrivers(), getLoads({ statuses: ['assigned', 'at_pickup', 'in_transit', 'at_delivery'] })])
  return (
    <>
      <PageHeader eyebrow={`${drivers.length} drivers`} title="Drivers" />
      <div className="card overflow-x-auto p-2">
        <table className="w-full min-w-[860px] text-left text-sm">
          <thead><tr className="label border-b border-line">
            <th className="p-3">Driver</th><th className="p-3">Truck</th><th className="p-3">Current load</th>
            <th className="p-3">Near</th><th className="p-3">Drive left</th><th className="p-3">Shift left</th><th className="p-3">Last ping</th>
          </tr></thead>
          <tbody>
            {drivers.map((d) => {
              const l = loads.find((x) => x.driver_id === d.id)
              return (
                <tr key={d.id} className="border-b border-line last:border-0">
                  <td className="p-3"><span className="flex items-center gap-3">
                    <span className="flex size-8 items-center justify-center rounded-full bg-navy text-xs font-bold text-white">{initials(d.full_name)}</span>
                    <span><span className="block font-semibold">{d.full_name}</span><span className="text-muted">{d.phone}</span></span>
                  </span></td>
                  <td className="p-3">{d.truck?.unit_number ?? '—'} <span className="text-muted">{d.truck && EQUIPMENT[d.truck.equipment]}</span></td>
                  <td className="p-3">{l ? <Link href={`/app/loads/${l.id}`} className="font-semibold text-brand-blue">{l.ref}</Link>
                    : <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">Available</span>}</td>
                  <td className="p-3 text-muted">{nearestCity(d.last_lat, d.last_lng) ?? '—'}</td>
                  <td className={`p-3 font-semibold ${d.drive_minutes_left < 60 ? 'text-orange-700' : ''}`}>{hm(d.drive_minutes_left)}</td>
                  <td className="p-3">{hm(d.shift_minutes_left)}</td>
                  <td className="p-3 text-muted">{ago(d.last_ping_at)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}
