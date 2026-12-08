export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
// New projects call it the publishable key; older ones the anon key. Either works.
export const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ''
export const MAPTILER_KEY = process.env.NEXT_PUBLIC_MAPTILER_KEY ?? ''
export const DRIVER_APP_URL = process.env.NEXT_PUBLIC_DRIVER_APP_URL ?? ''
export const REPO_URL = process.env.NEXT_PUBLIC_REPO_URL ?? ''
export const PORTFOLIO_URL = 'https://aimen-khan.vercel.app'
export const DEMO_DISPATCH_EMAIL = 'dispatch@convoyr-demo.app'
export const isConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY)
