import Link from 'next/link'
import { Logo } from '@/components/Logo'
import { demoLogin, signIn } from '../actions'

export const metadata = { title: 'Sign in' }

const ERRORS: Record<string, string> = {
  credentials: 'That email and password did not match.',
  demo: 'The demo login is not set up yet. Check DEMO_DISPATCH_EMAIL and DEMO_DISPATCH_PASSWORD.',
  config: 'Supabase is not configured. Add the keys to .env.local.',
}

export default async function LoginPage(props: PageProps<'/login'>) {
  const { error } = await props.searchParams
  const message = typeof error === 'string' ? ERRORS[error] : undefined
  return (
    <main className="flex min-h-screen items-center justify-center bg-navy px-4">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-8 flex justify-center"><Logo /></Link>
        <div className="rounded-2xl bg-white p-6">
          <h1 className="font-display text-2xl font-bold">Sign in to dispatch</h1>
          <p className="mt-1 text-sm text-muted">Or skip the form and open the demo carrier.</p>

          <form action={demoLogin} className="mt-5">
            <button className="btn btn-amber w-full py-3 text-base">Try the live demo</button>
          </form>

          <div className="my-5 flex items-center gap-3 text-xs text-muted">
            <span className="h-px flex-1 bg-line" /> or use an account <span className="h-px flex-1 bg-line" />
          </div>

          <form action={signIn} className="space-y-3">
            <input className="input" type="email" name="email" placeholder="Email" required autoComplete="email" />
            <input className="input" type="password" name="password" placeholder="Password" required autoComplete="current-password" />
            {message && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{message}</p>}
            <button className="btn btn-navy w-full">Sign in</button>
          </form>
        </div>
        <p className="mt-6 text-center text-xs text-slate-400">Portfolio demo with fictional data. Resets every night.</p>
      </div>
    </main>
  )
}
