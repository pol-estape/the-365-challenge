import { lazy, Suspense, useEffect, useRef } from 'react'
import { Bell, ShieldCheck, Settings, Trophy, UsersRound } from 'lucide-react'
import { BookOpen, CalendarDays, ChevronRight, Crown, History, LayoutDashboard, Swords, Users } from 'lucide-react'
import { Link, NavLink, useLocation, useParams } from 'react-router'
import { Avatar } from './Avatar.jsx'
import { InstallPrompt, OfflineNotice, UpdateBanner } from './PwaControls.jsx'
import SignOutButton from './SignOutButton.jsx'
import { useCompetition } from '../hooks/useCompetition.js'
import { useOnlineStatus } from '../hooks/usePwa.js'

const LeaguePage = lazy(() => import('../pages/LeaguePage.jsx'))
const leagueNavigation = [
  { to: '/', label: 'Tauler', icon: LayoutDashboard },
  { to: '/reptes', label: 'Reptes', icon: Trophy },
  { to: '/duels', label: 'Duels', icon: Swords },
  { to: '/validacions', label: 'Validacions', icon: ShieldCheck },
  { to: '/rivalitats', label: 'Rivalitats', icon: UsersRound },
  { to: '/palmares', label: 'Palmarès', icon: Trophy },
  { to: '/administracio', label: 'Administració', icon: Settings, admin: true },
  { to: '/participants', label: 'Participants', icon: Users },
  { to: '/historial', label: 'Historial', icon: History },
  { to: '/reglament', label: 'Reglament', icon: BookOpen },
]

const previewNavigation = leagueNavigation.filter(({ to }) => ['/reptes', '/reglament'].includes(to))

const connectionLabels = {
  connected: 'Connectat',
  reconnecting: 'Reconnectant…',
  offline: 'Sense connexió',
  error: 'Error de connexió',
}

function Navigation({ mobile = false }) {
  const { role, league } = useCompetition()
  return (
    <nav aria-label="Navegació principal" className={mobile ? 'flex gap-0.5 overflow-x-auto' : 'grid gap-1.5'}>
      {(league ? leagueNavigation : previewNavigation).filter((item) => (!item.admin || role === 'admin') && (!mobile || !item.admin)).map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} end={to === '/'} className={mobile ? 'nav-mobile min-w-16 flex-1' : 'nav-desktop'}>
          <Icon aria-hidden="true" size={mobile ? 18 : 19} />
          {mobile && to === '/validacions' ? 'Validar' : mobile && to === '/participants' ? 'Grup' : label}
        </NavLink>
      ))}
    </nav>
  )
}

function Brand() {
  return (
    <Link to="/" className="flex w-fit items-center gap-3" aria-label="Communist Medal League, tauler">
      <span className="brand-icon grid size-10 shrink-0 place-items-center rounded-xl">
        <Crown size={23} strokeWidth={2.25} aria-hidden="true" />
      </span>
      <span className="font-display text-[15px] leading-tight font-extrabold tracking-tight sm:text-[17px]">Communist <span className="text-gold">Medal</span> League</span>
    </Link>
  )
}

export default function AppLayout() {
  const { league, season, seasons, selectYear, me, role, participantById, challengeById, connection, refresh, notifications } = useCompetition()
  const online = useOnlineStatus()
  const preview = season.pendingActivation
  const isOffline = !online || connection === 'offline'
  const statusKey = isOffline ? 'offline' : connection
  const unread = notifications.filter((n) => !n.read_at).length
  const requests = league?.matches.filter((game) =>
    game.status === 'pending' && game.proposed_by !== me.id &&
    [game.defender, game.challenger].includes(me.id)
  ).length
  const { pathname } = useLocation()
  const { challengeId, participantId } = useParams()
  const activeSection = (league ? leagueNavigation : previewNavigation).find(({ to }) => pathname === to || pathname.startsWith(`${to}/`))
  const challenge = Object.hasOwn(challengeById, challengeId) ? challengeById[challengeId] : undefined
  const participant = Object.hasOwn(participantById, participantId) ? participantById[participantId] : undefined
  const detailTitle = pathname === '/administracio/seguretat' && role === 'admin'
    ? 'Seguretat' : challenge?.title ?? participant?.name
  const pageTitle = detailTitle ?? activeSection?.label ?? (preview ? 'Reptes' : 'Notificacions')
  const mainRef = useRef(null)
  const previousPath = useRef(pathname)

  useEffect(() => {
    document.title = `${pageTitle} · Communist Medal League`
    if (previousPath.current !== pathname) {
      window.scrollTo(0, 0)
      mainRef.current?.focus({ preventScroll: true })
      previousPath.current = pathname
    }
  }, [pageTitle, pathname])

  return (
    <div className="min-h-dvh lg:pl-58">
      <a href="#contingut" className="skip-link">Ves al contingut</a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-58 flex-col overflow-y-auto border-r border-line bg-sidebar px-5 pt-6 pb-5 lg:flex">
        <Brand />
        <p className="mt-12 mb-3 px-3 text-[10px] font-bold tracking-[0.17em] text-muted uppercase">Competició</p>
        <Navigation />
        <div className="mt-auto grid gap-3">
          <InstallPrompt compact />
          <div className="flex items-center gap-3 rounded-xl border border-line bg-field p-3">
            <span className="icon-tile size-9"><CalendarDays size={17} aria-hidden="true" /></span>
            <div className="min-w-0">
              <p className="text-xs font-bold">Temporada {season.year}</p>
              <p className="mt-0.5 text-xs text-muted">{preview ? 'Pendent d’activació' : <>{new Date(season.startsOn).toLocaleDateString('ca', { timeZone: 'UTC' })} – {new Date(season.endsOn).toLocaleDateString('ca', { timeZone: 'UTC' })}</>}</p>
            </div>
          </div>
        </div>
      </aside>

      <header className="border-b border-line bg-sidebar">
        <div className="mx-auto flex min-h-16 max-w-[1520px] flex-wrap py-2 items-center justify-between gap-2 px-4 sm:gap-5 sm:px-7 lg:px-8">
          <div className="lg:hidden"><Brand /></div>
          <div className="hidden min-w-0 items-center gap-2 text-sm lg:flex">
            {activeSection && <activeSection.icon size={16} aria-hidden="true" className="shrink-0 text-muted" />}
            {detailTitle ? (
              <>
                <Link to={activeSection?.to ?? '/reptes'} className="text-muted hover:text-accent">{activeSection?.label ?? 'Reptes'}</Link>
                <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-muted" />
                <span className="truncate font-semibold">{detailTitle}</span>
              </>
            ) : <span className="font-semibold">{pageTitle}</span>}
          </div>
          <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-4">
            {!preview && <span className="flex items-center gap-1.5 text-xs text-muted" role="status" title={connectionLabels[statusKey]}>
              <span aria-hidden="true" className={`size-2 rounded-full ${statusKey === 'connected' ? 'bg-emerald-600'
                : statusKey === 'reconnecting' ? 'bg-amber-500' : 'bg-red-600'}`} />
              <span className="max-sm:sr-only">{connectionLabels[statusKey]}</span>
            </span>}
            {role === 'admin' && <Link className="arrow-link lg:hidden" aria-label="Administració" to="/administracio"><Settings size={19} /></Link>}
            {seasons.length > 1 ? (
              <select aria-label="Temporada" className="field p-2 text-sm" value={season.year}
                onChange={(event) => selectYear(Number(event.target.value))}>
                {seasons.map(({ year }) => <option key={year} value={year}>{year}</option>)}
              </select>
            ) : <span className="season-pill max-sm:hidden" aria-label={`Temporada ${season.year}`}><span aria-hidden="true" />Temporada {season.year}</span>}
            {league && season.active && requests > 0 && (
              <Link to="/duels" className="arrow-link relative" aria-label={`Duels per respondre, ${requests}`}>
                <Swords size={20} aria-hidden="true" />
                <span className="absolute -top-1 -right-1 rounded-full bg-accent px-1.5 text-[11px] font-bold text-white">{requests}</span>
              </Link>
            )}
            {!preview && <Link to="/notificacions" className="arrow-link relative" aria-label={`Notificacions, ${unread} sense llegir`}>
              <Bell size={20} aria-hidden="true" />
              {unread > 0 && <span aria-hidden="true" className="absolute -top-1 -right-1 rounded-full bg-accent px-1.5 text-[11px] font-bold text-white">{unread > 99 ? '99+' : unread}</span>}
            </Link>}
            <Link to={`/participants/${me.id}`} className="flex min-w-0 items-center gap-2 hover:text-accent" aria-label={`El meu perfil, ${me.name}`}>
              <Avatar person={me} className="size-9" />
              <span className="hidden min-w-0 sm:block">
                <span className="block truncate text-sm font-bold">{me.name}</span>
                <span className="block text-xs text-muted">{role === 'admin' ? 'Administrador' : 'Participant'}</span>
              </span>
            </Link>
            <SignOutButton />
          </div>
        </div>
      </header>

      <main id="contingut" tabIndex={-1} ref={mainRef} className="mx-auto max-w-[1520px] px-4 pt-6 pb-26 outline-none sm:px-7 lg:px-8 lg:pt-8 lg:pb-10">
        <UpdateBanner />
        <InstallPrompt />
        {isOffline ? (
          <OfflineNotice message="Sense connexió a internet. Les dades mostrades són l’última còpia carregada en aquesta sessió i poden estar desactualitzades. No pots registrar ni validar resultats oficials sense connexió." />
        ) : !preview && connection !== 'connected' && (
          <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
            <p><strong>{connectionLabels[connection]}</strong> · Les dades en directe podrien estar desactualitzades.</p>
            {connection === 'error' && <button type="button" className="text-link text-xs" onClick={refresh}>Reintenta</button>}
          </div>
        )}
        {preview ? (
          <section className="game-panel mb-5" role="status">
            <h2>Temporada {season.year} pendent d’activació</h2>
            <p>Pots consultar el grup i el reglament. L’organització ha d’activar la lliga a Supabase abans que pugueu proposar reptes o votar.</p>
            <button type="button" className="text-link" onClick={refresh}>Comprova l’activació</button>
          </section>
        ) : !season.active && (
          <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-sm font-bold text-gold">
            {season.closed ? 'Temporada tancada. La classificació és definitiva.' :
              `Pretemporada · Proposeu i aproveu els reptes abans de l’1 de gener de ${season.year} a les 00.00, hora peninsular.`}
          </p>
        )}
        <Suspense fallback={<p role="status">Carregant la pàgina…</p>}>
          <LeaguePage />
        </Suspense>
      </main>

      <div className="mobile-bar fixed inset-x-0 bottom-0 z-30 border-t border-line bg-sidebar px-2 pt-2 lg:hidden">
        <Navigation mobile />
      </div>
    </div>
  )
}
