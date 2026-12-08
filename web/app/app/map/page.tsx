import { PageHeader } from '@/components/PageHeader'
import { FleetMapLazy } from '@/components/FleetMapLazy'
import { MapLegend } from '@/components/MapLegend'
import { fleetPoints, getDrivers, getLoads } from '@/lib/queries'

export const metadata = { title: 'Live map' }

export default async function MapPage() {
  const [drivers, loads] = await Promise.all([getDrivers(), getLoads({ statuses: ['assigned', 'at_pickup', 'in_transit', 'at_delivery'] })])
  const points = fleetPoints(drivers, loads)
  return (
    <>
      <PageHeader eyebrow="Trucks move once a minute from location pings" title="Live map">
        <MapLegend points={points} />
      </PageHeader>
      <div className="card p-3"><FleetMapLazy points={points} className="h-[calc(100vh-220px)] min-h-[480px]" /></div>
    </>
  )
}
