import { Suspense, useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../hooks/useAuth.js'
import { CompetitionContext } from '../hooks/useCompetition.js'
import { loadCompetition } from '../services/competition.js'
import { cleanUploads } from '../services/proofs.js'
import SignOutButton from './SignOutButton.jsx'

function Competition({ user }) {
  const navigate = useNavigate()
  const storageKey = 'season:' + user.id
  const [year, setYear] = useState(() => {
    try {
      return Number(sessionStorage.getItem(storageKey))
    } catch {
      return null
    }
  })
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({ status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    loadCompetition(year, signal).then((competition) => {
      if (!signal.aborted) setResult({ status: competition ? 'ready' : 'empty', competition })
    }).catch(() => {
      if (!signal.aborted) setResult({ status: 'error' })
    })
    return () => controller.abort()
  }, [year, attempt])

  const edition = result.competition?.season.year
  useEffect(() => {
    if (edition) cleanUploads(edition).catch(() => {})
  }, [edition])

  function refresh() {
    setResult({ status: 'loading' })
    setAttempt((value) => value + 1)
  }

  function selectYear(nextYear) {
    try {
      sessionStorage.setItem(storageKey, nextYear)
    } catch {
      // Si el navegador bloqueja l’emmagatzematge, mantenim la selecció en memòria.
    }
    setResult({ status: 'loading' })
    setYear(nextYear)
    setAttempt(attempt + 1)
    navigate('/')
  }

  if (result.status === 'ready') {
    return (
      <CompetitionContext.Provider value={{ ...result.competition, selectYear, refresh }}>
        <Suspense fallback={<p className="p-8 text-center" role="status">Carregant la competició…</p>}>
          <Outlet />
        </Suspense>
      </CompetitionContext.Provider>
    )
  }

  return (
    <main className="mx-auto max-w-lg px-4 py-12">
      <section className="panel grid gap-4 p-6">
        <h1 className="text-xl font-bold">The 365 Challenge</h1>
        {result.status === 'loading' ? <p role="status">Carregant la competició…</p> : (
          <>
            {result.status === 'error'
              ? <p role="alert">No s’han pogut carregar les dades. Comprova la connexió i torna-ho a provar.</p>
              : <p role="status">No tens cap competició disponible. Demana a l’administrador que comprovi el vincle del compte i la inscripció.</p>}
            <button type="button" className="primary-button" onClick={() => {
              setResult({ status: 'loading' })
              setAttempt(attempt + 1)
            }}>Torna-ho a provar</button>
          </>
        )}
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-sm text-muted">{user.email}</span>
          <SignOutButton />
        </div>
      </section>
    </main>
  )
}

export default function PrivateRoute() {
  const { user, recovery } = useAuth()
  const { pathname, search } = useLocation()
  if (!user) return <Navigate to="/login" state={{ from: pathname + search }} replace />
  if (recovery) return <Navigate to="/nova-contrasenya" replace />
  return <Competition key={user.id} user={user} />
}
