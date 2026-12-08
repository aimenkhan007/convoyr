'use client'
import { useActionState } from 'react'
import { CITIES } from '@/lib/cities'
import { createLoad, type FormState } from './actions'

export function NewLoadForm({ customers, defaultPickup }: { customers: { id: string; name: string }[]; defaultPickup: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createLoad, {})
  const cities = [...CITIES].sort((a, b) => a.city.localeCompare(b.city))
  return (
    <form action={action} className="card max-w-2xl space-y-4 p-6">
      <label className="block"><span className="label">Customer</span>
        <select name="customer" className="input mt-1" required defaultValue="">
          <option value="" disabled>Choose a customer</option>
          {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="label">Pickup city</span>
          <select name="from" className="input mt-1" required defaultValue="Dallas, TX">
            {cities.map((c) => <option key={c.city}>{c.city}</option>)}
          </select>
        </label>
        <label className="block"><span className="label">Delivery city</span>
          <select name="to" className="input mt-1" required defaultValue="Atlanta, GA">
            {cities.map((c) => <option key={c.city}>{c.city}</option>)}
          </select>
        </label>
        <label className="block"><span className="label">Pickup time</span>
          <input type="datetime-local" name="pickup" className="input mt-1" required defaultValue={defaultPickup} />
        </label>
        <label className="block"><span className="label">Equipment</span>
          <select name="equipment" className="input mt-1" defaultValue="dry_van">
            <option value="dry_van">53&apos; Dry van</option><option value="reefer">Reefer</option><option value="flatbed">Flatbed</option>
          </select>
        </label>
        <label className="block"><span className="label">Rate (USD)</span>
          <input type="number" name="rate" min="1" step="1" className="input mt-1" required placeholder="2400" />
        </label>
        <label className="block"><span className="label">Weight (lb)</span>
          <input type="number" name="weight" min="0" step="100" className="input mt-1" placeholder="38000" />
        </label>
      </div>
      {state.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      <button disabled={pending} className="btn btn-amber">{pending ? 'Saving…' : 'Book load and pick a driver'}</button>
      <p className="text-sm text-muted">Miles are estimated from the two cities. The load opens on the dispatch board with ranked drivers.</p>
    </form>
  )
}
