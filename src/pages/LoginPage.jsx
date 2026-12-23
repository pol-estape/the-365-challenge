import { ArrowLeft, ArrowRight, Crown } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../hooks/useAuth.js'
import { useOnlineStatus } from '../hooks/usePwa.js'
import { InstallPrompt, OfflineNotice, UpdateBanner } from '../components/PwaControls.jsx'
import SignOutButton from '../components/SignOutButton.jsx'

const headings = {
  login: 'Inicia la sessió',
  request: 'Recupera la contrasenya',
  reset: 'Tria una contrasenya nova',
}

const actions = {
  login: 'Inicia la sessió',
  request: 'Envia’m l’enllaç',
  reset: 'Desa la contrasenya',
}

function errorMessage(error, mode) {
  if (error.offline) return 'Cal connexió a internet per connectar amb el servei.'
  if (error.status === 429) return 'Hi ha hagut massa intents. Torna-ho a provar d’aquí a uns minuts.'
  if (!error.status || error.status >= 500) return 'No s’ha pogut connectar amb el servei. Torna-ho a provar.'
  if (mode === 'login') return 'No s’ha pogut iniciar la sessió. Revisa el correu i la contrasenya.'
  if (mode === 'request') return 'No s’ha pogut enviar l’enllaç. Revisa el correu i torna-ho a provar.'
  return 'No s’ha pogut desar. Prova una contrasenya més segura i diferent de l’anterior o demana un altre enllaç.'
}

function AuthForm({ mode, online }) {
  const { user, signIn, requestReset, changePassword } = useAuth()
  const navigate = useNavigate()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  async function submit(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const email = fields.get('email')?.trim()
    const password = fields.get('password')
    if (mode === 'reset' && password !== fields.get('repeat')) {
      setError('Les contrasenyes no coincideixen.')
      return
    }

    setPending(true)
    setError('')
    try {
      if (mode === 'request') {
        await requestReset(email)
        setSent(true)
      } else if (mode === 'reset') {
        await changePassword(password)
        navigate('/', { replace: true })
      } else {
        await signIn(email, password)
      }
    } catch (err) {
      setError(errorMessage(err, mode))
    } finally {
      setPending(false)
    }
  }

  if (sent) return <p role="status">Si el correu correspon a un compte, rebràs un enllaç. Obre’l en aquest mateix navegador.</p>

  return (
    <form className="grid gap-5" onSubmit={submit}>
      {mode !== 'reset' && (
        <label className="text-sm font-semibold">Correu electrònic
          <input type="email" name="email" autoComplete="email" required
            defaultValue={mode === 'request' ? user?.email : undefined}
            className="field mt-2 block w-full px-3 py-2.5 text-base font-normal" />
        </label>
      )}
      {mode !== 'request' && (
        <label className="text-sm font-semibold">{mode === 'reset' ? 'Contrasenya nova' : 'Contrasenya'}
          <input type="password" name="password" autoComplete={mode === 'reset' ? 'new-password' : 'current-password'} required
            className="field mt-2 block w-full px-3 py-2.5 text-base font-normal" />
        </label>
      )}
      {mode === 'reset' && (
        <label className="text-sm font-semibold">Repeteix la contrasenya
          <input type="password" name="repeat" autoComplete="new-password" required className="field mt-2 block w-full px-3 py-2.5 text-base font-normal" />
        </label>
      )}
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      <button type="submit" className="primary-button disabled:opacity-60" disabled={pending || !online}>
        {pending ? 'Un moment…' : actions[mode]} <ArrowRight size={17} aria-hidden="true" />
      </button>
    </form>
  )
}

export default function LoginPage({ mode = 'login' }) {
  const { user, recovery } = useAuth()
  const online = useOnlineStatus()
  const { state } = useLocation()
  useEffect(() => {
    document.title = headings[mode] + ' · Communist Medal League'
  }, [mode])

  if (recovery && mode !== 'reset') return <Navigate to="/nova-contrasenya" replace />
  if (user && mode === 'login') {
    const from = state?.from
    return <Navigate to={typeof from === 'string' && /^\/(?![\/\\])/.test(from) ? from : '/'} replace />
  }

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-8">
      <div className="w-full max-w-md">
        <UpdateBanner />
        <InstallPrompt />
        {!online && <OfflineNotice message="Estàs sense connexió. Cal connexió a internet per iniciar la sessió o recuperar la contrasenya." />}
        <section className="panel w-full overflow-hidden">
          <header className="login-poster border-b border-line p-6 sm:p-8">
            <div className="flex items-center gap-3 font-extrabold">
              <span className="brand-icon grid size-10 shrink-0 place-items-center rounded-xl"><Crown size={23} aria-hidden="true" /></span>
              <span className="text-balance">Communist <span className="text-amber-200">Medal</span> League</span>
            </div>
            <p className="mt-5 text-xs font-bold uppercase tracking-widest text-amber-200">Temporada 2027</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight">{headings[mode]}</h1>
          </header>
          <div className="grid gap-5 p-6 sm:p-8">
            {mode === 'reset' && !recovery ? (
              <p role="alert">L’enllaç no és vàlid o ha caducat. Demana’n un altre i obre’l al mateix navegador.</p>
            ) : <AuthForm key={mode} mode={mode} online={online} />}
            {mode === 'login' && (
              <p className="text-sm leading-relaxed text-muted">
                Entra amb el correu i la contrasenya habituals. Si és el primer cop que jugues,
                demana a l’organització que vinculi el teu correu al teu perfil.
              </p>
            )}
            {mode === 'request' ? (
              <Link to={user ? '/' : '/login'} className="text-link">
                <ArrowLeft size={16} aria-hidden="true" />
                {user ? 'Torna al tauler' : 'Torna a l’inici de sessió'}
              </Link>
            ) : !recovery && (
              <Link to="/recuperar" className="text-link">{mode === 'reset' ? 'Demana un altre enllaç' : 'Has oblidat la contrasenya?'}</Link>
            )}
            {user && <SignOutButton />}
          </div>
        </section>
      </div>
    </main>
  )
}
