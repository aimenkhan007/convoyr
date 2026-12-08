import { PageHeader } from '@/components/PageHeader'
import { createClient } from '@/lib/supabase/server'
import { NewLoadForm } from './NewLoadForm'
import { nowMs } from '@/lib/format'

export const metadata = { title: 'New load' }

export default async function NewLoadPage() {
  const supabase = await createClient()
  const { data: customers } = await supabase.from('customers').select('id, name').order('name')
  const t = new Date(nowMs() + 86400000)
  t.setMinutes(0, 0, 0)
  const local = new Date(t.getTime() - t.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
  return (
    <>
      <PageHeader eyebrow="Book the load" title="New load" />
      <NewLoadForm customers={customers ?? []} defaultPickup={local} />
    </>
  )
}
