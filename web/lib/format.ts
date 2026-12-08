import type { Equipment, Load, LoadStatus, Stop } from './types'

// The demo carrier runs out of Dallas, so times show in US Central.
export const TZ = 'America/Chicago'

const dayKey = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d)
const timeFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' })
const weekdayFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short' })
const longDateFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'long', month: 'long', day: 'numeric' })
const shortDateFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, month: 'short', day: 'numeric' })

export const time = (iso: string | null | undefined) => (iso ? timeFmt.format(new Date(iso)) : '—')
export const longDate = (d = new Date()) => longDateFmt.format(d)
export const shortDate = (iso: string | null | undefined) => (iso ? shortDateFmt.format(new Date(iso)) : '—')

/** "today", "tomorrow", "yesterday" or "Wed" */
export function dayLabel(iso: string, capital = false) {
  const d = new Date(iso)
  const now = new Date()
  const k = dayKey(d)
  let s: string
  if (k === dayKey(now)) s = 'today'
  else if (k === dayKey(new Date(now.getTime() + 86400000))) s = 'tomorrow'
  else if (k === dayKey(new Date(now.getTime() - 86400000))) s = 'yesterday'
  else if (Math.abs(d.getTime() - now.getTime()) < 6 * 86400000) return weekdayFmt.format(d)
  else return shortDateFmt.format(d)
  return capital ? s[0].toUpperCase() + s.slice(1) : s
}

/** "Today 6:40 PM", "Wed 7:00 AM" */
export const dayTime = (iso: string | null | undefined, capital = true) =>
  iso ? `${dayLabel(iso, capital)} ${time(iso)}` : '—'

export function ago(iso: string | null | undefined) {
  if (!iso) return 'never'
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.round(h / 24)}d ago`
}

export const money = (cents: number, decimals = false) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency', currency: 'USD',
    minimumFractionDigits: decimals ? 2 : 0, maximumFractionDigits: decimals ? 2 : 0,
  }).format(cents / 100)

export const num = (n: number | null | undefined) => (n == null ? '—' : new Intl.NumberFormat('en-US').format(n))

export function hm(min: number | null | undefined) {
  if (min == null) return '—'
  const h = Math.floor(min / 60)
  const m = Math.max(0, min % 60)
  return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`
}

export const EQUIPMENT: Record<Equipment, string> = { dry_van: "53' Dry van", reefer: 'Reefer', flatbed: 'Flatbed' }

export const STATUS: Record<LoadStatus | 'late', { label: string; badge: string; dot: string }> = {
  unassigned: { label: 'Unassigned', badge: 'bg-slate-100 text-slate-700', dot: 'bg-slate-400' },
  assigned: { label: 'Assigned', badge: 'bg-violet-100 text-violet-700', dot: 'bg-violet-500' },
  at_pickup: { label: 'At pickup', badge: 'bg-violet-100 text-violet-700', dot: 'bg-violet-500' },
  in_transit: { label: 'In transit', badge: 'bg-blue-100 text-blue-700', dot: 'bg-brand-blue' },
  at_delivery: { label: 'At delivery', badge: 'bg-sky-100 text-sky-700', dot: 'bg-sky-500' },
  delivered: { label: 'Delivered', badge: 'bg-emerald-100 text-emerald-700', dot: 'bg-emerald-500' },
  invoiced: { label: 'Invoiced', badge: 'bg-emerald-50 text-emerald-700', dot: 'bg-emerald-600' },
  late: { label: 'Delayed', badge: 'bg-orange-100 text-orange-700', dot: 'bg-orange-600' },
}

export const initials = (name: string | null | undefined) =>
  (name ?? '').split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()

export const sortedStops = (l: Pick<Load, 'stops'>) => [...(l.stops ?? [])].sort((a, b) => a.seq - b.seq)
export const pickupOf = (l: Pick<Load, 'stops'>): Stop | undefined => sortedStops(l).find((s) => s.kind === 'pickup')
export const deliveryOf = (l: Pick<Load, 'stops'>): Stop | undefined =>
  [...sortedStops(l)].reverse().find((s) => s.kind === 'delivery')
export const lane = (l: Pick<Load, 'stops'>) => `${pickupOf(l)?.city ?? '?'} → ${deliveryOf(l)?.city ?? '?'}`

const ACTIVE: LoadStatus[] = ['assigned', 'at_pickup', 'in_transit', 'at_delivery']
export const isActive = (s: LoadStatus) => ACTIVE.includes(s)

/** Late = the ETA is after the delivery window closes (only for loads still moving). */
export function isLate(l: Pick<Load, 'status' | 'eta' | 'stops'>) {
  const end = deliveryOf(l)?.window_end
  return isActive(l.status) && !!l.eta && !!end && new Date(l.eta) > new Date(end)
}
export const lateBy = (l: Pick<Load, 'eta' | 'stops'>) => {
  const end = deliveryOf(l)?.window_end
  if (!l.eta || !end) return 0
  return Math.max(0, Math.round((new Date(l.eta).getTime() - new Date(end).getTime()) / 60000))
}

/** 0..1 trip progress from the pickup departure and the ETA. */
export function progress(l: Pick<Load, 'status' | 'eta' | 'stops'>) {
  if (['at_delivery', 'delivered', 'invoiced'].includes(l.status)) return 1
  if (l.status !== 'in_transit') return 0
  const dep = pickupOf(l)?.departed_at
  if (!dep || !l.eta) return 0
  const start = new Date(dep).getTime()
  const end = new Date(l.eta).getTime()
  return Math.min(1, Math.max(0, (Date.now() - start) / Math.max(1, end - start)))
}

export const hasPod = (l: Pick<Load, 'documents'>) => (l.documents ?? []).some((d) => d.kind === 'pod')

export const displayStatus = (l: Pick<Load, 'status' | 'eta' | 'stops'>) => (isLate(l) ? 'late' : l.status)

export function cardSubline(l: Load & { documents?: { kind: string }[] }) {
  const p = pickupOf(l)
  const d = deliveryOf(l)
  const mi = `${num(l.miles)} mi`
  switch (l.status) {
    case 'unassigned':
    case 'assigned':
      return `Pickup ${dayTime(p?.window_start)} · ${mi}`
    case 'at_pickup':
      return `At pickup since ${time(p?.arrived_at)} · ${mi}`
    case 'in_transit':
      return `ETA ${dayTime(l.eta, false)}${isLate(l) ? ' · late' : ''} · ${mi}`
    case 'at_delivery':
      return `At delivery since ${time(d?.arrived_at)} · ${mi}`
    default: {
      const when = d?.departed_at ?? d?.arrived_at
      const label = when && dayLabel(when) === 'today' ? time(when) : when ? dayLabel(when, true) : ''
      return `Delivered ${label}${hasPod(l) ? '' : ' · POD missing'} · ${mi}`
    }
  }
}

/** Request-time clock for server components (pages are rendered per request). */
export const nowMs = () => Date.now()
export const msSince = (iso: string | null | undefined) => Date.now() - new Date(iso ?? 0).getTime()
