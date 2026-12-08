import Link from 'next/link'
import { Plus } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { EmptyState } from '@/components/EmptyState'
import { getLoads } from '@/lib/queries'
import { EQUIPMENT, STATUS, dayTime, displayStatus, lane, money, num, pickupOf } from '@/lib/format'
import type { LoadStatus } from '@/lib/types'

export const metadata = { title: 'Loads' }
const FILTERS: (LoadStatus | 'all')[] = ['all', 'unassigned', 'assigned', 'in_transit', 'delivered', 'invoiced']

export default async function LoadsPage(props: PageProps<'/app/loads'>) {
  const sp = await props.searchParams
  const q = typeof sp.q === 'string' ? sp.q.trim() : ''
  const status = typeof sp.status === 'string' && FILTERS.includes(sp.status as LoadStatus) ? (sp.status as LoadStatus) : 'all'
  const statuses = status === 'all' ? undefined : status === 'assigned' ? ['assigned', 'at_pickup'] : status === 'in_transit' ? ['in_transit', 'at_delivery'] : [status]
  const loads = await getLoads({ statuses, q })

  return (
    <>
      <PageHeader eyebrow={`${loads.length} loads`} title="Loads">
        <form className="flex gap-2">
          {status !== 'all' && <input type="hidden" name="status" value={status} />}
          <input name="q" defaultValue={q} className="input w-64" placeholder="Search ref, customer, driver, city" />
        </form>
        <Link href="/app/loads/new" className="btn btn-amber"><Plus className="size-4" /> New load</Link>
      </PageHeader>
      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link key={f} href={`/app/loads?status=${f}${q ? `&q=${encodeURIComponent(q)}` : ''}`}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold ${status === f ? 'border-navy bg-navy text-white' : 'border-line bg-white'}`}>
            {f === 'all' ? 'All' : STATUS[f].label}
          </Link>
        ))}
      </div>
      <div className="card overflow-x-auto p-2">
        {loads.length ? (
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead><tr className="label border-b border-line">
              <th className="p-3">Load</th><th className="p-3">Customer</th><th className="p-3">Lane</th><th className="p-3">Equipment</th>
              <th className="p-3">Driver</th><th className="p-3">Pickup</th><th className="p-3">Status</th><th className="p-3 text-right">Miles</th><th className="p-3 text-right">Rate</th>
            </tr></thead>
            <tbody>
              {loads.map((l) => (
                <tr key={l.id} className="border-b border-line last:border-0 hover:bg-canvas/60">
                  <td className="p-3"><Link href={`/app/loads/${l.id}`} className="font-semibold text-brand-blue">{l.ref}</Link></td>
                  <td className="p-3">{l.customer?.name}</td>
                  <td className="p-3 text-muted">{lane(l)}</td>
                  <td className="p-3">{EQUIPMENT[l.equipment]}</td>
                  <td className="p-3">{l.driver?.full_name ?? '—'}</td>
                  <td className="p-3 whitespace-nowrap">{dayTime(pickupOf(l)?.window_start)}</td>
                  <td className="p-3"><StatusBadge status={displayStatus(l)} /></td>
                  <td className="p-3 text-right">{num(l.miles)}</td>
                  <td className="p-3 text-right font-semibold">{money(l.rate_cents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <EmptyState title="No loads match">Try another search or filter.</EmptyState>}
      </div>
    </>
  )
}
