import { ArrowLeft, ChevronRight, Crown, Flag, Medal, Trophy } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { Avatar } from '../components/Avatar.jsx'
import StatCard from '../components/StatCard.jsx'
import NotFoundPage from './NotFoundPage.jsx'
import { useCompetition } from '../hooks/useCompetition.js'
import { formatRecord } from '../utils/competition.js'
import { personalStats } from '../utils/statistics.js'
import TrophyRoom from '../components/TrophyRoom.jsx'
import ProfileStats from '../components/ProfileStats.jsx'

function ProfileChallenges({ title, icon: Icon, challenges, emptyMessage }) {
  return (
    <section className="panel min-w-0">
      <h2 className="flex items-center gap-2.5 border-b border-line px-5 py-4 font-display text-xl font-bold">
        <Icon size={20} aria-hidden="true" className="text-gold" /> {title}
      </h2>
      {challenges.length ? (
        <ul className="divide-y divide-line">
          {challenges.map((challenge) => (
            <li key={challenge.id}>
              <Link to={`/reptes/${challenge.id}`} className="group flex items-center gap-3 px-5 py-3.5 text-sm hover:bg-field">
                <span className="min-w-0 flex-1 font-bold group-hover:text-accent">{challenge.title}</span>
                <span className="text-right text-muted tabular-nums">{formatRecord(challenge.record, challenge.unit)}</span>
                <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-accent" />
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="px-5 py-4 text-sm text-muted">{emptyMessage}</p>}
    </section>
  )
}

export default function ParticipantDetailPage() {
  const competition = useCompetition()
  const { currentChallenges, leaderboard, season, conquestHistory, challengeById } = competition
  const { hash } = useLocation()
  const { participantId } = useParams()
  useEffect(() => {
    if (hash === '#trofeus') document.getElementById('trofeus')?.scrollIntoView()
  }, [hash, participantId])
  const person = leaderboard.find(({ id }) => id === participantId)
  if (!person) return <NotFoundPage title="No hem trobat aquest participant" to="/participants" label="Torna als participants" />

  const owned = currentChallenges.filter(({ ownerId }) => ownerId === person.id)
  const stats = personalStats(competition, person.id)
  const bests = stats.bests.map((best) => ({ ...challengeById[best.challenge_id], record: best.record }))
  const crowned = currentChallenges.filter(({ championId }) => championId === person.id)
  const conquered = conquestHistory.filter((e) => e.participantId === person.id).map((e) => challengeById[e.challengeId])

  return (
    <>
      <Link to="/participants" className="text-link mb-4"><ArrowLeft size={16} aria-hidden="true" /> Tots els participants</Link>
      <header className="page-heading mb-6 rounded-2xl border border-line p-5 sm:p-8">
        <div className="flex flex-wrap items-center gap-4 sm:gap-5">
          <Avatar person={person} className="size-16 text-xl sm:size-20 sm:text-2xl" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gold">@{person.username}</p>
            <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-5xl">{person.name}</h1>
          </div>
        </div>
        <p className="mt-4 max-w-xl leading-relaxed text-muted">{person.bio}</p>
        <div className="game-actions mt-4">
          <a className="text-link" href="#trofeus"><Medal size={16} /> Sala de trofeus</a>
          <Link className="text-link" to={`/rivalitats?participant=${person.id}`}>Compara participants</Link>
        </div>
      </header>
      <dl className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <StatCard icon={Medal} tone="violet" label="Posició" value={person.position} />
        <StatCard icon={Trophy} label="Punts" value={person.points} />
        <StatCard icon={Crown} label="Corones vigents" value={person.crowns} />
        <StatCard icon={Flag} tone="green" label="Conquestes" value={person.conquests} />
        <StatCard icon={Flag} tone="green" label="Punts permanents" value={person.permanent} />
        <StatCard icon={Trophy} label={season.closed ? 'Punts de tancament' : 'Punts provisionals'} value={person.provisional} />
        <StatCard icon={Crown} label="Corones pròpies" value={person.own_crowns} />
        <StatCard icon={Crown} label="Corones alienes" value={person.other_crowns} />
      </dl>
      <p className="mb-5 text-sm text-muted">Bonificacions de tres reptes · {person.bonuses} × 5 punts. Segons llocs en reptes aliens · {person.seconds} × 2 punts.</p>
      <ProfileStats key={person.id} stats={stats} />
      <div className="grid items-start gap-5 md:grid-cols-2">
        <ProfileChallenges icon={Trophy} title="Millors marques personals" challenges={bests} emptyMessage="Encara no té marques oficials." />
        <ProfileChallenges icon={Flag} title="Conquestes" challenges={conquered} emptyMessage="Encara no ha superat cap propietari." />
        <ProfileChallenges icon={Crown} title="Corones vigents" challenges={crowned} emptyMessage="Ara mateix no té cap corona." />
        <ProfileChallenges icon={Flag} title="Reptes proposats" challenges={owned} emptyMessage="Encara no ha proposat cap repte." />
      </div>
      {stats.medals && <TrophyRoom medals={stats.medals} own={owned.length} />}
    </>
  )
}
