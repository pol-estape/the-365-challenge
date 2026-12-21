import { Activity, ArrowRight, Crown, Flag, Swords, Trophy, Users } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import { Link } from 'react-router'
import ActivityList from '../components/ActivityList.jsx'
import { ParticipantLink } from '../components/Avatar.jsx'
import StatCard from '../components/StatCard.jsx'
import { useCompetition } from '../hooks/useCompetition.js'
import { daysLeft } from '../utils/statistics.js'

function Position({ position }) {
  const badge = useRef(null)
  const previous = useRef(position)
  useLayoutEffect(() => {
    const direction = Math.sign(previous.current - position)
    previous.current = position
    if (!direction || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const animation = badge.current.animate([
      { transform: `translateY(${direction * 9}px)`, opacity: 0.45 },
      { transform: 'translateY(0)', opacity: 1 },
    ], { duration: 350, easing: 'ease-out' })
    return () => animation.cancel()
  }, [position])
  return <span ref={badge} className={`rank rank-${position}`}>{position}</span>
}

function Leaderboard() {
  const { leaderboard, season } = useCompetition()
  return (
    <section className="panel min-w-0" aria-labelledby="classificacio">
      <header className="flex items-center gap-3 p-4 sm:px-5 sm:py-4.5">
        <span className="icon-tile size-9"><Trophy size={18} aria-hidden="true" /></span>
        <h2 id="classificacio" className="font-display text-lg font-bold sm:text-xl">Classificació {season.closed ? 'final' : 'general'}</h2>
      </header>
      <table className="w-full border-collapse text-sm" aria-labelledby="classificacio">
        <thead className="border-y border-line bg-field text-[10px] tracking-wide text-muted uppercase sm:text-[11px]">
          <tr>
            <th scope="col" className="w-10 py-3 pl-3 text-left sm:w-16 sm:pl-5"><span aria-hidden="true">#</span><span className="sr-only">Posició</span></th>
            <th scope="col" className="py-3 text-left">Participant</th>
            <th scope="col" className="px-2 py-3 text-right sm:text-center">Corones</th>
            <th scope="col" className="hidden px-2 py-3 text-center sm:table-cell">Conquestes</th>
            <th scope="col" className="py-3 pr-3 pl-2 text-right sm:pr-5">Punts</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {leaderboard.map((person) => (
            <tr key={person.id} className={person.position === 1 ? 'bg-honey/10' : 'hover:bg-field/70'}>
              <td className="py-3 pl-3 sm:pl-5"><Position position={person.position} /></td>
              <th scope="row" className="py-3 text-left">
                <ParticipantLink person={person} showUsername size="size-8 sm:size-9" />
              </th>
              <td className="px-2 py-3 text-right font-semibold text-gold tabular-nums sm:text-center">
                <span className="inline-flex items-center gap-1.5"><Crown size={15} aria-hidden="true" className="hidden fill-honey text-amber-700 sm:block" />{person.crowns}</span>
              </td>
              <td className="hidden px-2 py-3 text-center text-muted tabular-nums sm:table-cell">{person.conquests}</td>
              <td className="py-3 pr-3 pl-2 text-right font-bold tabular-nums sm:pr-5">{person.points}
                <span className="block text-xs font-normal whitespace-nowrap text-muted">{person.permanent} + {person.provisional}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="border-t border-line p-4 text-xs text-muted">Punts permanents + {season.closed ? 'punts de tancament' : 'punts provisionals'}. Obre un perfil per veure’n el detall.</p>
    </section>
  )
}

export default function HomePage() {
  const { activity, conquestHistory, currentChallenges, leaderboard, season } = useCompetition()
  const days = daysLeft(season)
  return (
    <>
      <section className="hero relative overflow-hidden rounded-2xl border" aria-labelledby="hero-title">
        <div className="relative z-10 px-5 pt-7 sm:w-1/2 sm:py-9 sm:pr-0 sm:pl-8 xl:pl-10">
          <p className="mb-3 inline-flex items-center gap-2 text-[10px] font-bold tracking-[0.19em] text-accent uppercase sm:text-xs">
            <Swords size={16} aria-hidden="true" />
            {season.closed ? 'Edició finalitzada' : days === 1 ? 'Últim dia' : `Queden ${days} dies`}
          </p>
          <h1 id="hero-title" className="font-display leading-[1.02] font-extrabold tracking-[-0.055em]">
            Conquereix<br /> <span className="text-accent">la corona.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-[23rem] text-sm leading-relaxed text-balance text-hero-copy sm:mx-0 sm:text-[15px]">
            Tres reptes per participant i 365 dies per superar els rècords dels teus amics.
          </p>
          <Link to="/reptes" className="primary-button mt-5">Explora els reptes <ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
      </section>

      <dl className="my-5 grid grid-cols-2 gap-3 sm:my-6 sm:gap-4 md:grid-cols-4" aria-label="Xifres de la competició">
        <StatCard icon={Users} tone="violet" label="Participants" value={leaderboard.length} />
        <StatCard icon={Swords} tone="blue" label="Reptes" value={currentChallenges.length} />
        <StatCard icon={Crown} tone="gold" label="Corones en joc" value={currentChallenges.length} />
        <StatCard icon={Flag} tone="green" label="Conquestes" value={conquestHistory.length} />
      </dl>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.66fr)_minmax(0,1fr)] xl:gap-6">
        <Leaderboard />

        <section className="panel min-w-0" aria-labelledby="activitat">
          <header className="flex items-center gap-3 border-b border-line p-4 sm:px-5 sm:py-4.5">
            <span className="icon-tile tone-blue size-9"><Activity size={18} aria-hidden="true" /></span>
            <h2 id="activitat" className="font-display text-lg font-bold sm:text-xl">Activitat recent</h2>
          </header>
          <ActivityList events={activity.slice(0, 4)} />
          <div className="border-t border-line px-4 py-4 sm:px-5">
            <Link to="/historial" className="text-link">Veure l’historial <ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
        </section>
      </div>
    </>
  )
}
