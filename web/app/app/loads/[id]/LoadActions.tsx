'use client'
import { toast } from 'sonner'

export function LoadActions({ token, driver }: { token: string; driver: string | null }) {
  async function share() {
    const url = `${window.location.origin}/track/${token}`
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Tracking link copied', { description: url })
    } catch {
      toast.message('Tracking link', { description: url })
    }
  }
  return (
    <div className="flex flex-wrap gap-2">
      <button onClick={share} className="btn btn-outline">Share tracking link</button>
      <a href={`/track/${token}`} target="_blank" className="btn btn-outline">Open tracking page</a>
      <button
        onClick={() => toast.info(driver ? `Messaging ${driver} is not part of this demo.` : 'No driver on this load yet.')}
        className="btn btn-navy"
      >
        Message driver
      </button>
    </div>
  )
}
