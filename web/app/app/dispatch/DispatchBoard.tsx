'use client'
import Link from 'next/link'
import { useEffect, useMemo, useState, useTransition } from 'react'
import { toast } from 'sonner'
import {
  DndContext, PointerSensor, KeyboardSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent,
} from '@dnd-kit/core'
import { ArrowRight, X } from 'lucide-react'
import {
  EQUIPMENT, STATUS, cardSubline, dayTime, deliveryOf, hm, initials, lane, money, num, pickupOf,
} from '@/lib/format'
import type { Equipment, Load, LoadStatus } from '@/lib/types'
import { assignDriver, moveLoad, rankDrivers, type Ranked } from './actions'

type Column = { id: LoadStatus; label: string; includes: LoadStatus[] }
const COLUMNS: Column[] = [
  { id: 'unassigned', label: 'Unassigned', includes: ['unassigned'] },
  { id: 'assigned', label: 'Assigned', includes: ['assigned', 'at_pickup'] },
  { id: 'in_transit', label: 'In transit', includes: ['in_transit', 'at_delivery'] },
  { id: 'delivered', label: 'Delivered', includes: ['delivered'] },
]
const columnOf = (s: LoadStatus) => COLUMNS.find((c) => c.includes.includes(s))?.id ?? 'unassigned'

function Card({ load, selected, onSelect }: { load: Load; selected: boolean; onSelect: () => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: load.id })
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined
  return (
    <button
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      onClick={onSelect}
      className={`block w-full touch-none rounded-xl border-2 bg-white p-4 text-left transition-shadow ${
        selected ? 'border-amber' : 'border-transparent hover:border-line'} ${isDragging ? 'z-50 shadow-xl' : ''}`}
    >
      <div className="flex justify-between text-sm font-medium text-muted">
        <span>{load.ref}</span><span>{EQUIPMENT[load.equipment]}</span>
      </div>
      <p className="mt-1.5 font-semibold leading-snug">{lane(load)}</p>
      <p className="mt-1.5 text-sm text-muted">{cardSubline(load)}</p>
      <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
        <span className="flex items-center gap-2 text-sm">
          <span className="flex size-7 items-center justify-center rounded-full bg-canvas text-[11px] font-bold text-muted">
            {load.driver ? initials(load.driver.full_name) : '—'}
          </span>
          {load.driver?.full_name ?? 'Unassigned'}
        </span>
        <span className="font-bold">{money(load.rate_cents)}</span>
      </div>
    </button>
  )
}

function ColumnView({ col, loads, selected, onSelect }: {
  col: Column; loads: Load[]; selected?: string; onSelect: (id: string) => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id: col.id })
  return (
    <section ref={setNodeRef} className={`min-h-64 rounded-2xl p-3 transition-colors ${isOver ? 'bg-amber/15' : 'bg-[#e9edf3]'}`}>
      <header className="mb-3 flex items-center justify-between px-1">
        <span className="flex items-center gap-2 font-semibold">
          <span className={`size-2.5 rounded-full ${STATUS[col.id].dot}`} />{col.label}
        </span>
        <span className="rounded-full bg-white px-2 text-sm font-semibold">{loads.length}</span>
      </header>
      <div className="space-y-3">
        {loads.map((l) => <Card key={l.id} load={l} selected={selected === l.id} onSelect={() => onSelect(l.id)} />)}
        {!loads.length && <p className="px-1 py-6 text-center text-sm text-muted">Drop a load here</p>}
      </div>
    </section>
  )
}

function Panel({ load, onClose }: { load: Load; onClose: () => void }) {
  const [ranked, setRanked] = useState<Ranked[] | null>(null)
  const [pick, setPick] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const canAssign = load.status === 'unassigned' || load.status === 'assigned'

  useEffect(() => {
    if (!canAssign) return
    let live = true
    rankDrivers(load.id).then((r) => {
      if (!live) return
      if (r.ok) { setRanked(r.data); setPick(r.data[0]?.driver_id ?? null) } else toast.error(r.error)
    })
    return () => { live = false; setRanked(null) }
  }, [load.id, canAssign])

  const assign = () => pick && start(async () => {
    const name = ranked?.find((r) => r.driver_id === pick)?.full_name
    const r = await assignDriver(load.id, pick)
    if (r.ok) toast.success(`${load.ref} assigned to ${name}`, { description: 'Rate confirmation sent to the driver app.' })
    else toast.error(r.error)
  })

  const p = pickupOf(load)
  return (
    <aside className="card h-fit p-5 xl:sticky xl:top-6">
      <div className="flex items-start justify-between">
        <p className="text-sm font-medium text-muted">{load.ref} · {EQUIPMENT[load.equipment]}</p>
        <button onClick={onClose} className="-mr-2 -mt-2 rounded-lg p-2 text-muted hover:bg-canvas" aria-label="Close"><X className="size-4" /></button>
      </div>
      <h2 className="font-display text-xl font-bold">{lane(load)}</h2>
      <p className="text-sm text-muted">Pickup {dayTime(p?.window_start)} · {num(load.miles)} mi · {money(load.rate_cents)}</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-canvas p-3"><p className="text-sm text-muted">Rate per mile</p>
          <p className="text-lg font-bold">{load.miles ? money(load.rate_cents / load.miles, true) : '—'}</p></div>
        <div className="rounded-xl bg-canvas p-3"><p className="text-sm text-muted">Weight</p>
          <p className="text-lg font-bold">{num(load.weight_lb)} lb</p></div>
      </div>

      {canAssign ? (
        <>
          <h3 className="mb-2 mt-5 font-semibold">Best-fit drivers</h3>
          {!ranked && <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-canvas" />)}</div>}
          {ranked && !ranked.length && <p className="text-sm text-muted">No free drivers right now.</p>}
          <div className="space-y-2">
            {ranked?.map((r) => (
              <button key={r.driver_id} onClick={() => setPick(r.driver_id)}
                className={`flex w-full items-center gap-3 rounded-xl border-2 p-3 text-left ${pick === r.driver_id ? 'border-navy' : 'border-line hover:border-slate-300'}`}>
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-navy text-sm font-bold text-white">{initials(r.full_name)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{r.full_name}</span>
                  <span className="block text-sm text-muted">
                    {r.miles_away} mi away · {hm(r.drive_minutes_left)} drive time left
                    {r.equipment !== load.equipment && ` · ${EQUIPMENT[r.equipment as Equipment]}`}
                  </span>
                </span>
                <span className={`rounded-full px-2 py-0.5 text-sm font-bold ${
                  r.score >= 85 ? 'bg-emerald-100 text-emerald-800' : r.score >= 60 ? 'bg-amber/20 text-amber-900' : 'bg-slate-100 text-slate-600'}`}>
                  {r.score}%
                </span>
              </button>
            ))}
          </div>
          <button onClick={assign} disabled={!pick || pending} className="btn btn-amber mt-4 w-full py-3 text-base">
            {pending ? 'Assigning…' : load.driver ? 'Reassign & send rate confirmation' : 'Assign & send rate confirmation'}
          </button>
          <p className="mt-3 text-sm text-muted">Driver fit uses distance to pickup, hours-of-service left and equipment type.</p>
        </>
      ) : (
        <div className="mt-5 space-y-1 text-sm">
          <p><span className="text-muted">Driver:</span> {load.driver?.full_name ?? '—'}</p>
          <p><span className="text-muted">Delivery:</span> {deliveryOf(load)?.name}, {deliveryOf(load)?.city}</p>
          {load.eta && <p><span className="text-muted">ETA:</span> {dayTime(load.eta)}</p>}
        </div>
      )}
      <Link href={`/app/loads/${load.id}`} className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-blue">
        Open load record <ArrowRight className="size-4" />
      </Link>
    </aside>
  )
}

export function DispatchBoard({ loads: initial, initialSelected }: { loads: Load[]; initialSelected?: string }) {
  const [loads, setLoads] = useState(initial)
  const [filter, setFilter] = useState<Equipment | 'all'>('all')
  const [selected, setSelected] = useState<string | undefined>(initialSelected ?? [...initial].filter((l) => l.status === 'unassigned').sort((a, b) => a.ref.localeCompare(b.ref))[0]?.id)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor))

  // A server refresh (Realtime) replaces local state
  const [seen, setSeen] = useState(initial)
  if (seen !== initial) { setSeen(initial); setLoads(initial) }

  const visible = useMemo(() => loads.filter((l) => filter === 'all' || l.equipment === filter), [loads, filter])
  const current = loads.find((l) => l.id === selected)

  async function onDragEnd(e: DragEndEvent) {
    const to = e.over?.id as LoadStatus | undefined
    const load = loads.find((l) => l.id === e.active.id)
    if (!to || !load || columnOf(load.status) === to) return
    if (to !== 'unassigned' && !load.driver_id) {
      setSelected(load.id)
      toast.info(`Pick a driver for ${load.ref} first`)
      return
    }
    const before = loads
    setLoads((ls) => ls.map((l) => (l.id === load.id ? { ...l, status: to, ...(to === 'unassigned' ? { driver: null, driver_id: null } : {}) } : l)))
    const r = await moveLoad(load.id, to)
    if (!r.ok) { setLoads(before); toast.error(r.error) }
    else toast.success(`${load.ref} moved to ${COLUMNS.find((c) => c.id === to)?.label}`)
  }

  return (
    <>
      <div className="-mt-2 mb-5 flex flex-wrap gap-2">
        {(['all', 'dry_van', 'reefer', 'flatbed'] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            className={`rounded-full border px-4 py-2 text-sm font-semibold ${filter === f ? 'border-navy bg-navy text-white' : 'border-line bg-white hover:bg-canvas'}`}>
            {f === 'all' ? 'All equipment' : f === 'dry_van' ? 'Dry van' : EQUIPMENT[f]}
          </button>
        ))}
      </div>
      <div className={`grid gap-5 ${current ? 'xl:grid-cols-[1fr_380px]' : ''}`}>
        <DndContext sensors={sensors} onDragEnd={onDragEnd}>
          <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
            {COLUMNS.map((c) => (
              <ColumnView key={c.id} col={c} selected={selected} onSelect={setSelected}
                loads={visible.filter((l) => columnOf(l.status) === c.id)} />
            ))}
          </div>
        </DndContext>
        {current && <Panel key={current.id} load={current} onClose={() => setSelected(undefined)} />}
      </div>
    </>
  )
}
