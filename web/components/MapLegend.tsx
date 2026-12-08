import type { FleetPoint } from '@/lib/queries'

export function MapLegend({ points }: { points: FleetPoint[] }) {
  const n = (s: FleetPoint['state']) => points.filter((p) => p.state === s).length
  const items = [
    { c: 'bg-brand-blue', l: 'In transit', v: n('moving') },
    { c: 'bg-orange-700', l: 'Delayed', v: n('late') },
    { c: 'bg-amber', l: 'At a stop', v: n('stopped') },
    { c: 'bg-slate-400', l: 'Idle', v: n('idle') },
  ]
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
      {items.map((i) => (
        <span key={i.l} className="inline-flex items-center gap-1.5">
          <span className={`size-2.5 rounded-full ${i.c}`} /> {i.l} {i.v}
        </span>
      ))}
    </div>
  )
}
