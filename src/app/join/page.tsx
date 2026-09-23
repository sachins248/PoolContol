// The public "join your facility" page — where the self-serve join-code
// signup flow starts (no login needed, since the person has no account yet).
import '../auth/auth.css'
import { JoinClient } from './join-client'

export const metadata = { title: 'Join Your Facility — PoolControl.ai' }

export default function JoinPage() {
  return <JoinClient />
}
