// Moves every in-transit demo truck one step. pg_cron already calls simulate_trucks() in the
// database every minute; this function lets you trigger a step by hand or from another scheduler.
import { createClient } from 'npm:@supabase/supabase-js@2'

Deno.serve(async () => {
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data, error } = await supabase.rpc('simulate_trucks')
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ moved: data })
})
