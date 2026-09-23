// Two different Supabase clients for server-side code, and it matters which
// one you use:
//  - createClient(): reads the logged-in person's session cookie, so queries
//    still go through RLS as that person. Use this by default.
//  - createServiceClient(): uses the service-role key, which bypasses RLS
//    entirely. Only for server actions/routes that have already checked the
//    caller's role/facility themselves (see requireUserForAction in auth.ts) —
//    e.g. writing an audit result, or an admin panel action.
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export function createClient() {
  const cookieStore = cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Server component — cookies can be set in middleware
          }
        },
      },
    }
  )
}

// Bypasses RLS — only call this after checking the caller's permissions yourself.
export function createServiceClient() {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      cookies: {
        getAll() { return [] },
        setAll() {},
      },
    }
  )
}
