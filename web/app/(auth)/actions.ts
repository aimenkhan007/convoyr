'use server'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { isConfigured } from '@/lib/env'

export async function signIn(formData: FormData) {
  if (!isConfigured) redirect('/login?error=config')
  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get('email') ?? ''),
    password: String(formData.get('password') ?? ''),
  })
  if (error) redirect('/login?error=credentials')
  redirect('/app')
}

/** One click: signs in as the demo dispatcher. Credentials live in env vars, never in code. */
export async function demoLogin() {
  const email = process.env.DEMO_DISPATCH_EMAIL
  const password = process.env.DEMO_DISPATCH_PASSWORD
  if (!isConfigured || !email || !password) redirect('/login?error=demo')
  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) redirect('/login?error=demo')
  redirect('/app')
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
