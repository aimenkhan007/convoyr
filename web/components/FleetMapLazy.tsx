'use client'
import dynamic from 'next/dynamic'

// MapLibre needs the browser, so it never renders on the server.
export const FleetMapLazy = dynamic(() => import('./FleetMap'), {
  ssr: false,
  loading: () => <div className="h-[420px] w-full animate-pulse rounded-xl bg-[#e8edf4]" />,
})
