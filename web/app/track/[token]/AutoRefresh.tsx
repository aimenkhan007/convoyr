'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'

export const TrackMapLazy = dynamic(() => import('./TrackMap'), {
  ssr: false, loading: () => <div className="h-72 w-full animate-pulse rounded-xl bg-[#e8edf4] sm:h-96" />,
})

/** The public page has no login, so it polls once a minute instead of using Realtime. */
export function AutoRefresh({ seconds = 60 }: { seconds?: number }) {
  const router = useRouter()
  useEffect(() => {
    const t = setInterval(() => router.refresh(), seconds * 1000)
    return () => clearInterval(t)
  }, [router, seconds])
  return null
}
