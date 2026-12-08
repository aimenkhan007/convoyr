import { PageHeader } from '@/components/PageHeader'
import { getTrucks } from '@/lib/queries'
import { EQUIPMENT, num } from '@/lib/format'

export const metadata = { title: 'Fleet & maintenance' }

export default async function FleetPage() {
  const trucks = await getTrucks()
  const due = (t: (typeof trucks)[number]) => (t.next_service_mi ?? Infinity) - (t.odometer_mi ?? 0)
  const sorted = [...trucks].sort((a, b) => due(a) - due(b))
  return (
    <>
      <PageHeader eyebrow={`${trucks.length} trucks · ${trucks.filter((t) => due(t) <= 600).length} due for service soon`} title="Fleet & maintenance" />
      <div className="card overflow-x-auto p-2">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead><tr className="label border-b border-line">
            <th className="p-3">Unit</th><th className="p-3">Equipment</th><th className="p-3">Trailer</th><th className="p-3">Driver</th>
            <th className="p-3 text-right">Odometer</th><th className="p-3">Next service</th><th className="p-3 text-right">Fuel</th>
          </tr></thead>
          <tbody>
            {sorted.map((t) => {
              const left = due(t)
              return (
                <tr key={t.id} className="border-b border-line last:border-0">
                  <td className="p-3 font-semibold">{t.unit_number}</td>
                  <td className="p-3">{EQUIPMENT[t.equipment]}</td>
                  <td className="p-3 text-muted">{t.trailer_number ?? '—'}</td>
                  <td className="p-3">{t.drivers?.[0]?.full_name ?? <span className="text-muted">Spare</span>}</td>
                  <td className="p-3 text-right">{num(t.odometer_mi)} mi</td>
                  <td className="p-3">
                    {Number.isFinite(left) ? (
                      <span className={left <= 600 ? 'font-semibold text-orange-700' : ''}>
                        {t.service_note ?? 'Service'} in {num(left)} mi
                      </span>
                    ) : '—'}
                  </td>
                  <td className="p-3 text-right">{t.fuel_pct ?? '—'}%</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}
