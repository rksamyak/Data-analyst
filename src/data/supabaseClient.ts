import { createClient } from '@supabase/supabase-js'

export const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim()
export const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim()
export const hasSupabase = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)

// Only the public anon key is ever used in the browser. Security is enforced by Row Level Security.
export const sb = hasSupabase
  ? createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, { auth: { persistSession: true, autoRefreshToken: true } })
  : (null as never)
