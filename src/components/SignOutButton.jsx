import { LogOut } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../hooks/useAuth.js'

export default function SignOutButton() {
  const { signOut } = useAuth()
  const [status, setStatus] = useState('idle')

  async function handleClick() {
    setStatus('pending')
    try {
      await signOut()
    } catch {
      setStatus('error')
    }
  }

  return (
    <div className="relative shrink-0">
      <button type="button" className="text-link min-h-11 px-2" onClick={handleClick} disabled={status === 'pending'} title="Tanca la sessió">
        <LogOut size={18} aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">Tanca la sessió</span>
      </button>
      {status === 'error' && (
        <p role="alert" className="panel absolute right-0 z-40 w-52 p-3 text-sm text-red-800">
          No s’ha pogut tancar la sessió. Comprova la connexió i torna-ho a provar.
        </p>
      )}
    </div>
  )
}
