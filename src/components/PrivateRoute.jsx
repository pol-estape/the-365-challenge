import { Suspense, useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../hooks/useAuth.js'
import { useOnlineStatus } from '../hooks/usePwa.js'
import { CompetitionContext } from '../hooks/useCompetition.js'
import { firstLeagueYear, loadCompetition } from '../services/competition.js'
import { watchCompetition } from '../services/realtime.js'
import { getSupabase } from '../services/supabase.js'
import { cleanUploads } from '../services/proofs.js'
import ErrorBoundary from './ErrorBoundary.jsx'
import SignOutButton from './SignOutButton.jsx'

function Competition({ user }) {
  const navigate = useNavigate()
  const online = useOnlineStatus()
  const storageKey = 'season:' + user.id
  const [year, setYear] = useState(() => {
    try {
      const saved = Number(sessionStorage.getItem(storageKey))
      return saved >= firstLeagueYear ? saved : null
    } catch {
      return null
    }
  })
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({ status: 'loading' })
  const [connection, setConnection] = useState('reconnecting')

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    let live
    function onData(competition) {
      if (!signal.aborted) setResult(competition
        ? { status: 'ready', competition, refresh: live.refresh, saved: live.saved }
        : { status: 'empty' })
    }
    loadCompetition(year, signal).then((snapshot) => {
      if (signal.aborted) return
      if (snapshot?.competition.season.pendingActivation) {
        const refresh = () => setAttempt((n) => n + 1)
        setResult({ status: 'ready', competition: snapshot.competition, refresh })
        const timer = setTimeout(refresh, 60000)
        signal.addEventListener('abort', () => clearTimeout(timer), { once: true })
        return
      }
      if (snapshot) live = watchCompetition(getSupabase(), snapshot, { onData, onStatus: setConnection })
      onData(snapshot?.competition)
    }).catch(() => {
      if (!signal.aborted) setResult({ status: 'error' })
    })
    return () => {
      controller.abort()
      live?.stop()
    }
  }, [year, attempt])

  const season = result.competition?.season
  const edition = !season?.pendingActivation && season?.year
  useEffect(() => {
    if (edition && online) cleanUploads(edition).catch(() => {})
  }, [edition, online])

  useEffect(() => {
    if (online && result.status === 'error') {
      const timer = setTimeout(() => setAttempt((prev) => prev + 1), 15000)
      return () => clearTimeout(timer)
    }
  }, [online, result.status, attempt])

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
      <CompetitionContext.Provider value={{ ...result.competition, selectYear, connection, refresh: result.refresh, saved: result.saved }}>
        <ErrorBoundary>
          <Suspense fallback={<p className="p-8 text-center" role="status">Carregant la competició…</p>}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </CompetitionContext.Provider>
    )
  }

  return (
    <main className="mx-auto max-w-lg px-4 py-12">
      <section className="panel grid gap-4 p-6">
        <h1 className="text-xl font-bold">Communist Medal League</h1>
        {result.status === 'loading' ? <p role="status">Carregant la competició…</p> : (
          <>
            {result.status === 'error'
              ? <p role="alert">{online
                ? 'No s’han pogut carregar les dades. Comprova la connexió i torna-ho a provar.'
                : 'Estàs sense connexió a internet. Cal connexió per carregar les dades oficials de la competició.'}</p>
              : <p role="status">No tens cap inscripció disponible a la lliga de medalles. Demana a l’administrador que comprovi el vincle del compte i la inscripció.</p>}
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
  const { pathname, search, hash } = useLocation()
  if (!user) return <Navigate to="/login" state={{ from: pathname + search + hash }} replace />
  if (recovery) return <Navigate to="/nova-contrasenya" replace />
  return <Competition key={user.id} user={user} />
}
