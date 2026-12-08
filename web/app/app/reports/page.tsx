import { PageHeader } from '@/components/PageHeader'
import { getLoads } from '@/lib/queries'
import { deliveryOf, money, msSince, num } from '@/lib/format'

export const metadata = { title: 'Reports' }

function Bars({ rows }: { rows: { label: string; value: number; text: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="mb-1 flex justify-between text-sm"><span>{r.label}</span><span className="font-semibold">{r.text}</span></div>
          <div className="h-2 rounded-full bg-canvas"><div className="h-2 rounded-full bg-brand-blue" style={{ width: `${(r.value / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  )
}

export default async function ReportsPage() {
  const loads = (await getLoads({ statuses: ['delivered', 'invoiced'] }))
    .filter((l) => msSince(deliveryOf(l)?.arrived_at) < 30 * 86400000)
  const group = (key: (l: (typeof loads)[number]) => string) => {
    const m = new Map<string, { rev: number; n: number; mi: number; onTime: number }>()
    for (const l of loads) {
      const k = key(l)
      const g = m.get(k) ?? { rev: 0, n: 0, mi: 0, onTime: 0 }
      const d = deliveryOf(l)
      g.rev += l.rate_cents; g.n++; g.mi += l.miles ?? 0
      if (d?.arrived_at && (!d.window_end || new Date(d.arrived_at) <= new Date(d.window_end))) g.onTime++
      m.set(k, g)
    }
    return [...m.entries()]
  }
  const byCustomer = group((l) => l.customer?.name ?? '—').sort((a, b) => b[1].rev - a[1].rev).slice(0, 8)
  const byDriver = group((l) => l.driver?.full_name ?? '—').sort((a, b) => b[1].rev - a[1].rev).slice(0, 8)
  const totalMi = loads.reduce((s, l) => s + (l.miles ?? 0), 0)
  const totalRev = loads.reduce((s, l) => s + l.rate_cents, 0)

  return (
    <>
      <PageHeader eyebrow={`Last 30 days · ${loads.length} loads · ${num(totalMi)} mi · ${totalMi ? money(totalRev / totalMi, true) : '—'} per mile`} title="Reports" />
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-6"><h2 className="mb-4 text-lg font-semibold">Revenue by customer</h2>
          <Bars rows={byCustomer.map(([k, g]) => ({ label: k, value: g.rev, text: money(g.rev) }))} /></section>
        <section className="card p-6"><h2 className="mb-4 text-lg font-semibold">Revenue by driver</h2>
          <Bars rows={byDriver.map(([k, g]) => ({ label: `${k} · ${Math.round((g.onTime / g.n) * 100)}% on time`, value: g.rev, text: money(g.rev) }))} /></section>
      </div>
    </>
  )
}
