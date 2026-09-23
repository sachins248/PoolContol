'use server'

// Flips is_first_login off once someone finishes (or skips) the welcome
// screen, then sends them to their role's real home page.
import { requireUserForAction } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

function roleHomePage(role: string): string {
  if (role === 'lifeguard') return '/my-profile'
  if (role === 'corporate') return '/dashboard'
  if (role === 'super_admin') return '/admin'
  return '/schedule'
}

export async function markFirstLoginComplete() {
  const { profile } = await requireUserForAction()
  const supabase = createClient()

  await supabase
    .from('user_profiles')
    .update({ is_first_login: false })
    .eq('id', profile.id)

  redirect(roleHomePage(profile.role))
}
