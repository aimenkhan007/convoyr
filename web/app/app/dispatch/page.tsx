import { PageHeader } from '@/components/PageHeader'
import { RealtimeRefresh } from '@/components/RealtimeRefresh'
import { getLoads } from '@/lib/queries'
import { deliveryOf, msSince, nowMs, shortDate } from '@/lib/format'
import { DispatchBoard } from './DispatchBoard'

export const metadata = { title: 'Dispatch board' }

export default async function DispatchPage(props: PageProps<'/app/dispatch'>) {
  const { load } = await props.searchParams
  const loads = (await getLoads({ statuses: ['unassigned', 'assigned', 'at_pickup', 'in_transit', 'at_delivery', 'delivered'] }))
    // Delivered column: only the last few days
    .filter((l) => l.status !== 'delivered' ||
      msSince(deliveryOf(l)?.arrived_at ?? l.created_at) < 4 * 86400000)
  const monday = new Date(nowMs())
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))

  return (
    <>
      <RealtimeRefresh channel="board" tables={['loads', 'documents']} />
      <PageHeader eyebrow={`Week of ${shortDate(monday.toISOString())} · Dallas terminal`} title="Dispatch board" />
      <DispatchBoard loads={loads} initialSelected={typeof load === 'string' ? load : undefined} />
    </>
  )
}
