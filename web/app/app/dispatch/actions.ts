'use server'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import type { LoadStatus } from '@/lib/types'

export type Ranked = {
  driver_id: string; full_name: string; unit_number: string; equipment: string
  miles_away: number; drive_minutes_left: number; score: number
}
type Result<T = null> = { ok: true; data: T } | { ok: false; error: string }

const MOVABLE: LoadStatus[] = ['unassigned', 'assigned', 'in_transit', 'delivered']

export async function moveLoad(loadId: string, status: LoadStatus): Promise<Result> {
  if (!MOVABLE.includes(status)) return { ok: false, error: 'Unknown column' }
  const supabase = await createClient()
  const { error } = await supabase.rpc('staff_set_status', { p_load: loadId, p_status: status })
  if (error) return { ok: false, error: error.message }
  revalidatePath('/app', 'layout')
  return { ok: true, data: null }
}

export async function rankDrivers(loadId: string): Promise<Result<Ranked[]>> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('rank_drivers', { p_load: loadId })
  if (error) return { ok: false, error: error.message }
  return { ok: true, data: (data ?? []) as Ranked[] }
}

export async function assignDriver(loadId: string, driverId: string): Promise<Result> {
  const supabase = await createClient()
  const { error } = await supabase.rpc('assign_driver', { p_load: loadId, p_driver: driverId })
  if (error) return { ok: false, error: error.message }
  revalidatePath('/app', 'layout')
  return { ok: true, data: null }
}
