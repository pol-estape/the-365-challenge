import { useEffect, useState } from 'react'
import { AuthContext } from '../hooks/useAuth.js'
import { getSupabase } from '../services/supabase.js'

async function check(request) {
  const { error } = await request
  if (error) throw error
}

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined)
  const [recovery, setRecovery] = useState(false)
  const [configError, setConfigError] = useState(false)

  useEffect(() => {
    try {
      // INITIAL_SESSION arriba després de restaurar la sessió o processar l’enllaç.
      const { data } = getSupabase().auth.onAuthStateChange((event, session) => {
        setUser(session?.user ?? null)
        if (event === 'PASSWORD_RECOVERY') setRecovery(true)
        if (!session) setRecovery(false)
      })
      return () => data.subscription.unsubscribe()
    } catch {
      setConfigError(true)
    }
  }, [])

  if (configError) {
    return <main className="panel mx-auto mt-12 max-w-md p-6" role="alert">No s’ha pogut iniciar Supabase. Revisa l’URL i la clau publicable de la configuració.</main>
  }
  if (user === undefined) {
    return <main className="p-8 text-center text-muted" role="status">Comprovant la sessió…</main>
  }

  const { auth } = getSupabase()
  const value = {
    user,
    recovery,
    signIn: (email, password) => check(auth.signInWithPassword({ email, password })),
    signOut: () => check(auth.signOut({ scope: 'local' })),
    requestReset: (email) => check(auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + '/nova-contrasenya',
    })),
    async changePassword(password) {
      await check(auth.updateUser({ password }))
      setRecovery(false)
    },
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
