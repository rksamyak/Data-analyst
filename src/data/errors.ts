/** Turn PostgREST / Auth / Storage errors into messages a user can act on. */
export function friendly(err: unknown): Error {
  const e = err as { code?: string; message?: string; status?: number; details?: string; name?: string }
  const msg = e?.message ?? 'Something went wrong'
  if (/call_logs_check"/.test(msg)) return new Error('This answer needs a database update. Run the newest script in supabase/migrations.')
  if (e?.name === 'TypeError' && /fetch|network/i.test(msg)) return new Error('Network error. Check your connection and try again.')
  if (/not allowed to access|Database error saving new user/i.test(msg)) return new Error('This email is not allowed to access this CRM.')
  if (/Invalid login credentials/i.test(msg)) return new Error('Incorrect email or password.')
  if (/Email not confirmed/i.test(msg)) return new Error('Please confirm your email first. Check your inbox.')
  if (/already registered|already been registered/i.test(msg)) return new Error('An account with this email already exists.')
  if (/Invalid or expired invitation/i.test(msg)) return new Error('This invitation is invalid or has expired. Ask your admin for a new one.')
  if (/rate limit/i.test(msg)) return new Error('Too many attempts. Please wait a minute and try again.')
  if (/Password should be/i.test(msg)) return new Error(msg)
  switch (e?.code) {
    case 'PGRST205': return new Error('This feature needs a database update. Run the newest script in supabase/migrations.')
    case '42501': return new Error(/row-level security/i.test(msg) || /permission denied/i.test(msg) ? 'You don’t have permission to do that.' : msg)
    case '23505': return new Error('A record with these details already exists.')
    case '23503': return new Error('This record is linked to other data and can’t be changed that way.')
    case '23502': return new Error('A required field is missing.')
    case '23514': return new Error('One of the values is not allowed. Please check the form.')
    case '22P02': return new Error('One of the values has an invalid format.')
    case 'P0002': return new Error('That record no longer exists.')
    case 'PGRST116': return new Error('That record no longer exists or you can’t access it.')
    case 'PGRST301': case '401': return new Error('Your session expired. Please sign in again.')
  }
  if (e?.status === 401) return new Error('Your session expired. Please sign in again.')
  if (/row-level security/i.test(msg)) return new Error('You don’t have permission to do that.')
  return new Error(msg)
}
