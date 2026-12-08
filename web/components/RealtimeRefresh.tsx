'use client'
import { useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

/** Re-renders the page (server data) when any of these tables change. Debounced. */
export function RealtimeRefresh({ tables, channel }: { tables: string[]; channel: string }) {
  const router = useRouter()
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const key = tables.join(',')

  useEffect(() => {
    const supabase = createClient()
    let ch = supabase.channel(`${channel}-${Math.random().toString(36).slice(2)}`)
    for (const table of key.split(',')) {
      ch = ch.on('postgres_changes', { event: '*', schema: 'public', table }, () => {
        clearTimeout(timer.current)
        timer.current = setTimeout(() => router.refresh(), 600)
      })
    }
    ch.subscribe()
    return () => {
      clearTimeout(timer.current)
      supabase.removeChannel(ch)
    }
  }, [key, channel, router])

  return null
}
