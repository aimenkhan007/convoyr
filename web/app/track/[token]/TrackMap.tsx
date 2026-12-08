'use client'
import { useEffect, useRef } from 'react'
import { Map as MapLibre, Marker } from 'maplibre-gl'
import '@/lib/maplibre'
import { MAPTILER_KEY } from '@/lib/env'

const STYLE = MAPTILER_KEY
  ? `https://api.maptiler.com/maps/dataviz-light/style.json?key=${MAPTILER_KEY}`
  : 'https://tiles.openfreemap.org/styles/positron'

type P = { lat: number; lng: number }
const dot = (color: string, size = 14) => {
  const el = document.createElement('div')
  el.style.cssText = `width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:3px solid white;box-shadow:0 1px 4px rgba(0,0,0,.3)`
  return el
}

export default function TrackMap({ origin, destination, truck }: { origin: P; destination: P; truck: P | null }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!box.current) return
    const map = new MapLibre({ container: box.current, style: STYLE, interactive: true, attributionControl: { compact: true } })
    map.scrollZoom.disable()
    map.on('load', () => {
      map.addSource('route', { type: 'geojson', data: { type: 'Feature', properties: {},
        geometry: { type: 'LineString', coordinates: [[origin.lng, origin.lat], [destination.lng, destination.lat]] } } })
      map.addLayer({ id: 'route', type: 'line', source: 'route', paint: { 'line-color': '#2563EB', 'line-width': 3, 'line-dasharray': [2, 2] } })
    })
    new Marker({ element: dot('#0B1220') }).setLngLat([origin.lng, origin.lat]).addTo(map)
    new Marker({ element: dot('#0B1220') }).setLngLat([destination.lng, destination.lat]).addTo(map)
    if (truck) new Marker({ element: dot('#F59E0B', 22) }).setLngLat([truck.lng, truck.lat]).addTo(map)
    map.fitBounds([[Math.min(origin.lng, destination.lng), Math.min(origin.lat, destination.lat)],
      [Math.max(origin.lng, destination.lng), Math.max(origin.lat, destination.lat)]], { padding: 50, duration: 0 })
    return () => map.remove()
  }, [origin.lat, origin.lng, destination.lat, destination.lng, truck?.lat, truck?.lng, truck])
  return <div ref={box} className="h-72 w-full overflow-hidden rounded-xl bg-[#e8edf4] sm:h-96" />
}
