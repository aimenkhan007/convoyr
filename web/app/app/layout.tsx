import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Sidebar } from '@/components/Sidebar'
import { getMe } from '@/lib/queries'
import { createClient } from '@/lib/supabase/server'
import { DRIVER_APP_URL } from '@/lib/env'
import { signOut } from '@/app/(auth)/actions'

export default async function AppLayout({ children }: LayoutProps<'/app'>) {
  const me = await getMe()
  if (!me) redirect('/login')

  if (me.role === 'driver') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-navy p-6 text-center text-white">
        <div className="max-w-sm space-y-4">
          <h1 className="font-display text-2xl font-bold">Hi {me.full_name.split(' ')[0]}, this is the dispatch office</h1>
          <p className="text-slate-300">Drivers use the Convoyr driver app.</p>
          {DRIVER_APP_URL && <a href={DRIVER_APP_URL} className="btn btn-amber">Open the driver app</a>}
          <form action={signOut}><button className="text-sm text-slate-400 underline">Sign out</button></form>
        </div>
      </main>
    )
  }

  const supabase = await createClient()
  const { count } = await supabase.from('trucks').select('id', { count: 'exact', head: true })

  return (
    <div className="lg:flex">
      <Sidebar org={me.org?.name ?? 'Your carrier'} user={me.full_name} trucks={count ?? 0} />
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
        {children}
        <p className="mt-10 text-xs text-muted">
          Convoyr is a portfolio demo with fictional data. It resets every night.{' '}
          <Link href="/" className="underline">About this project</Link>
        </p>
      </main>
    </div>
  )
}
