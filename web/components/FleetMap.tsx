'use client'
import { useEffect, useRef } from 'react'
import { Map as MapLibre, Marker, NavigationControl, Popup, type GeoJSONSource } from 'maplibre-gl'
import { createClient } from '@/lib/supabase/client'
import '@/lib/maplibre'
import { MAPTILER_KEY } from '@/lib/env'
import type { FleetPoint } from '@/lib/queries'

const COLORS: Record<FleetPoint['state'], string> = {
  moving: '#2563EB', late: '#C2410C', stopped: '#F59E0B', idle: '#94A3B8',
}
// MapTiler when a key is set, otherwise OpenFreeMap (free, no key)
const STYLE = MAPTILER_KEY
  ? `https://api.maptiler.com/maps/dataviz-light/style.json?key=${MAPTILER_KEY}`
  : 'https://tiles.openfreemap.org/styles/positron'

type Row = { id: string; last_lat: number | null; last_lng: number | null; last_speed_mph: number | null }

function routesGeoJSON(points: FleetPoint[]): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = []
  for (const p of points) {
    if (!p.from || !p.to) continue
    const color = COLORS[p.state]
    features.push(
      { type: 'Feature', properties: { kind: 'all' }, geometry: { type: 'LineString', coordinates: [p.from, p.to] } },
      { type: 'Feature', properties: { kind: 'done', color }, geometry: { type: 'LineString', coordinates: [p.from, [p.lng, p.lat]] } },
      { type: 'Feature', properties: { kind: 'left', color }, geometry: { type: 'LineString', coordinates: [[p.lng, p.lat], p.to] } },
    )
  }
  return { type: 'FeatureCollection', features }
}

function markerEl(p: FleetPoint) {
  const el = document.createElement('button')
  el.type = 'button'
  el.setAttribute('aria-label', `${p.unit ?? ''} ${p.name}`)
  el.style.cssText = `width:18px;height:18px;border-radius:9999px;background:${COLORS[p.state]};border:3px solid white;box-shadow:0 1px 4px rgba(11,18,32,.35);cursor:pointer`
  return el
}

const label = (p: FleetPoint) =>
  `${p.unit ?? 'Truck'} · ${p.state === 'moving' || p.state === 'late' ? `${p.speed ?? 0} mph` : p.state === 'idle' ? 'available' : 'at stop'}`

export default function FleetMap({ points, className = 'h-[420px]', highlight }: {
  points: FleetPoint[]; className?: string; highlight?: string
}) {
  const box = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibre | null>(null)
  const markers = useRef(new Map<string, { m: Marker; popup: Popup }>())
  const data = useRef(points)

  // Build the map once
  useEffect(() => {
    if (!box.current) return
    const map = new MapLibre({
      container: box.current, style: STYLE, center: [-92, 34.5], zoom: 4, attributionControl: { compact: true },
    })
    mapRef.current = map
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right')
    map.scrollZoom.disable()
    map.on('click', () => map.scrollZoom.enable())

    map.on('load', () => {
      map.addSource('routes', { type: 'geojson', data: routesGeoJSON(data.current) })
      map.addLayer({ id: 'route-all', type: 'line', source: 'routes', filter: ['==', ['get', 'kind'], 'all'],
        paint: { 'line-color': '#cbd5e1', 'line-width': 6, 'line-opacity': 0.7 }, layout: { 'line-cap': 'round' } })
      map.addLayer({ id: 'route-done', type: 'line', source: 'routes', filter: ['==', ['get', 'kind'], 'done'],
        paint: { 'line-color': ['get', 'color'], 'line-width': 3 }, layout: { 'line-cap': 'round' } })
      map.addLayer({ id: 'route-left', type: 'line', source: 'routes', filter: ['==', ['get', 'kind'], 'left'],
        paint: { 'line-color': ['get', 'color'], 'line-width': 2, 'line-dasharray': [1.5, 2], 'line-opacity': 0.8 } })
    })

    for (const p of data.current) {
      const popup = new Popup({ closeButton: false, offset: 14 }).setHTML(
        `${label(p)}<br><span style="font-weight:400;opacity:.8">${p.name}${p.loadRef ? ` · <a href="/app/loads/${p.loadId}" style="text-decoration:underline">${p.loadRef}</a>` : ''}</span>`)
      const m = new Marker({ element: markerEl(p) }).setLngLat([p.lng, p.lat]).setPopup(popup).addTo(map)
      markers.current.set(p.id, { m, popup })
      if (p.loadRef && p.loadRef === highlight) m.togglePopup()
    }
    const withPos = data.current.filter((p) => p.state !== 'idle')
    if (withPos.length > 1) {
      const lngs = withPos.flatMap((p) => [p.lng, ...(p.to ? [p.to[0]] : []), ...(p.from ? [p.from[0]] : [])])
      const lats = withPos.flatMap((p) => [p.lat, ...(p.to ? [p.to[1]] : []), ...(p.from ? [p.from[1]] : [])])
      map.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: 40, duration: 0 })
    } else if (withPos.length === 1) {
      map.jumpTo({ center: [withPos[0].lng, withPos[0].lat], zoom: 6 })
    }

    const store = markers.current
    return () => { store.clear(); map.remove(); mapRef.current = null }
  }, [highlight])

  // Move markers when the simulator or a driver sends a new position
  useEffect(() => {
    const supabase = createClient()
    const ch = supabase
      .channel(`fleet-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'drivers' }, (payload: { new: unknown }) => {
        const row = payload.new as Row
        if (row.last_lat == null || row.last_lng == null) return
        const p = data.current.find((x) => x.id === row.id)
        const mk = markers.current.get(row.id)
        if (!p || !mk) return
        p.lat = row.last_lat; p.lng = row.last_lng; p.speed = row.last_speed_mph
        mk.m.setLngLat([p.lng, p.lat])
        mk.popup.setHTML(`${label(p)}<br><span style="font-weight:400;opacity:.8">${p.name}${p.loadRef ? ` · ${p.loadRef}` : ''}</span>`)
        const src = mapRef.current?.getSource('routes') as GeoJSONSource | undefined
        src?.setData(routesGeoJSON(data.current))
      })
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [])

  return <div ref={box} className={`w-full overflow-hidden rounded-xl bg-[#e8edf4] ${className}`} />
}
