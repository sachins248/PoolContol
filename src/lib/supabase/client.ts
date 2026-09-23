// The Supabase client for use IN THE BROWSER (client components). It's signed
// in as the logged-in person, so every query it makes still goes through RLS.
import { createBrowserClient } from '@supabase/ssr'

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}
