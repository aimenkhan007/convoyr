import Link from 'next/link'
import { PageHeader } from '@/components/PageHeader'
import { KpiCard } from '@/components/KpiCard'
import { RealtimeRefresh } from '@/components/RealtimeRefresh'
import { getInvoices } from '@/lib/queries'
import { money, msSince, shortDate } from '@/lib/format'
import { markPaid } from './actions'

export const metadata = { title: 'Billing' }

export default async function BillingPage() {
  const invoices = await getInvoices()
  const open = invoices.filter((i) => i.status === 'sent')
  const paid30 = invoices.filter((i) => i.status === 'paid' && msSince(i.paid_at) < 30 * 86400000)
  return (
    <>
      <RealtimeRefresh channel="billing" tables={['invoices']} />
      <PageHeader eyebrow="Invoices are created the moment a POD arrives" title="Billing" />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <KpiCard label="Outstanding" value={money(open.reduce((s, i) => s + i.total_cents, 0))} sub={`${open.length} invoices sent`} />
        <KpiCard label="Paid, last 30 days" value={money(paid30.reduce((s, i) => s + i.total_cents, 0))} sub={`${paid30.length} invoices`} />
        <KpiCard label="Average invoice" value={money(invoices.length ? invoices.reduce((s, i) => s + i.total_cents, 0) / invoices.length : 0)} sub={`${invoices.length} total`} />
      </div>
      <div className="card overflow-x-auto p-2">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead><tr className="label border-b border-line">
            <th className="p-3">Invoice</th><th className="p-3">Load</th><th className="p-3">Customer</th><th className="p-3">Issued</th>
            <th className="p-3">Status</th><th className="p-3 text-right">Total</th><th className="p-3" />
          </tr></thead>
          <tbody>
            {invoices.map((i) => (
              <tr key={i.id} className="border-b border-line last:border-0">
                <td className="p-3 font-semibold">{i.number}</td>
                <td className="p-3">{i.load && <Link href={`/app/loads/${i.load.id}`} className="font-semibold text-brand-blue">{i.load.ref}</Link>}</td>
                <td className="p-3">{i.load?.customer?.name}</td>
                <td className="p-3 text-muted">{shortDate(i.issued_at)}</td>
                <td className="p-3">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${i.status === 'paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber/20 text-amber-900'}`}>
                    {i.status === 'paid' ? `Paid ${shortDate(i.paid_at)}` : 'Sent'}
                  </span>
                </td>
                <td className="p-3 text-right font-semibold">{money(i.total_cents, true)}</td>
                <td className="p-3 text-right">
                  {i.status === 'sent' && (
                    <form action={markPaid}><input type="hidden" name="id" value={i.id} />
                      <button className="btn btn-outline px-3 py-1.5 text-xs">Mark paid</button></form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
