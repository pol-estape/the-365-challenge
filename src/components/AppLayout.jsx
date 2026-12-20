import { useEffect, useRef } from 'react'
import { BookOpen, CalendarDays, ChevronRight, Crown, History, LayoutDashboard, Swords, Users } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation, useParams } from 'react-router'
import { season } from '../data/competition.js'
import { challengeById, participantById } from '../utils/competition.js'

const navigation = [
  { to: '/', label: 'Tauler', icon: LayoutDashboard },
  { to: '/reptes', label: 'Reptes', icon: Swords },
  { to: '/participants', label: 'Participants', icon: Users },
  { to: '/historial', label: 'Historial', icon: History },
  { to: '/reglament', label: 'Reglament', icon: BookOpen },
]

function Navigation({ mobile = false }) {
  return (
    <nav aria-label="Navegació principal" className={mobile ? 'grid grid-cols-5 gap-1' : 'grid gap-1.5'}>
      {navigation.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} end={to === '/'} className={mobile ? 'nav-mobile' : 'nav-desktop'}>
          <Icon aria-hidden="true" size={mobile ? 18 : 19} />
          {label}
        </NavLink>
      ))}
    </nav>
  )
}

function Brand() {
  return (
    <Link to="/" className="flex w-fit items-center gap-3" aria-label="The 365 Challenge, tauler">
      <span className="brand-icon grid size-10 shrink-0 place-items-center rounded-xl">
        <Crown size={23} strokeWidth={2.25} aria-hidden="true" />
      </span>
      <span className="font-display text-[15px] leading-tight font-extrabold tracking-tight sm:text-[17px]">The <span className="text-gold">365</span> Challenge</span>
    </Link>
  )
}

export default function AppLayout() {
  const { pathname } = useLocation()
  const { challengeId, participantId } = useParams()
  const activeSection = navigation.find(({ to }) => pathname === to || pathname.startsWith(`${to}/`))
  const challenge = Object.hasOwn(challengeById, challengeId) ? challengeById[challengeId] : undefined
  const participant = Object.hasOwn(participantById, participantId) ? participantById[participantId] : undefined
  const detailTitle = challenge?.title ?? participant?.name
  const pageTitle = detailTitle ?? activeSection?.label ?? 'Pàgina desconeguda'
  const mainRef = useRef(null)
  const previousPath = useRef(pathname)

  useEffect(() => {
    document.title = `${pageTitle} · The 365 Challenge`
    if (previousPath.current !== pathname) {
      window.scrollTo(0, 0)
      mainRef.current?.focus({ preventScroll: true })
      previousPath.current = pathname
    }
  }, [pageTitle, pathname])

  return (
    <div className="min-h-dvh lg:pl-58">
      <a href="#contingut" className="skip-link">Ves al contingut</a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-58 flex-col border-r border-line bg-sidebar px-5 pt-6 pb-5 lg:flex">
        <Brand />
        <p className="mt-12 mb-3 px-3 text-[10px] font-bold tracking-[0.17em] text-muted uppercase">Competició</p>
        <Navigation />
        <div className="mt-auto flex items-center gap-3 rounded-xl border border-line bg-field p-3">
          <span className="icon-tile size-9"><CalendarDays size={17} aria-hidden="true" /></span>
          <div className="min-w-0">
            <p className="text-xs font-bold">Temporada {season.year}</p>
            <p className="mt-0.5 text-xs text-muted">Gener – desembre</p>
          </div>
        </div>
      </aside>

      <header className="border-b border-line bg-sidebar">
        <div className="mx-auto flex h-16 max-w-[1520px] items-center justify-between gap-2 px-4 sm:gap-5 sm:px-7 lg:px-8">
          <div className="lg:hidden"><Brand /></div>
          <div className="hidden min-w-0 items-center gap-2 text-sm lg:flex">
            {activeSection && <activeSection.icon size={16} aria-hidden="true" className="shrink-0 text-muted" />}
            {detailTitle ? (
              <>
                <Link to={activeSection.to} className="text-muted hover:text-accent">{activeSection.label}</Link>
                <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-muted" />
                <span className="truncate font-semibold">{detailTitle}</span>
              </>
            ) : <span className="font-semibold">{pageTitle}</span>}
          </div>
          <span className="season-pill shrink-0"><span aria-hidden="true" />Temporada {season.year}</span>
        </div>
      </header>

      <main id="contingut" tabIndex={-1} ref={mainRef} className="mx-auto max-w-[1520px] px-4 pt-6 pb-26 outline-none sm:px-7 lg:px-8 lg:pt-8 lg:pb-10">
        <Outlet />
      </main>

      <div className="mobile-bar fixed inset-x-0 bottom-0 z-30 border-t border-line bg-sidebar px-2 pt-2 lg:hidden">
        <Navigation mobile />
      </div>
    </div>
  )
}
