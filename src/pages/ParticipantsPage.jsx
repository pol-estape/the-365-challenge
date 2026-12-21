import { ArrowUpRight, Crown, Trophy, Users } from 'lucide-react'
import { Link } from 'react-router'
import { Avatar } from '../components/Avatar.jsx'
import PageHeading from '../components/PageHeading.jsx'
import { useCompetition } from '../hooks/useCompetition.js'

export default function ParticipantsPage() {
  const { leaderboard } = useCompetition()
  return (
    <>
      <PageHeading icon={Users} title="Participants" description="Coneix qui competeix i consulta els seus reptes, corones i punts." />
      <Link to="/rivalitats" className="text-link mb-5">Rivalitats i mapa de conquestes <ArrowUpRight size={16} /></Link>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {leaderboard.map((person) => (
          <li key={person.id}>
            <Link to={`/participants/${person.id}`} className="panel hover-panel group block h-full p-5">
              <div className="flex items-start gap-3">
                <Avatar person={person} className="size-12 text-base" />
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-xl leading-tight font-bold group-hover:text-accent">{person.name}</h2>
                  <p className="mt-1 text-sm text-muted">@{person.username}</p>
                </div>
                <ArrowUpRight size={19} aria-hidden="true" className="shrink-0 text-muted group-hover:text-accent" />
              </div>
              <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-4 text-sm">
                <div className="flex flex-wrap items-center gap-x-1.5">
                  <dt className="inline-flex items-center gap-1.5 text-muted"><Crown size={16} aria-hidden="true" className="text-gold" /> Corones</dt>
                  <dd className="font-bold">{person.crowns}</dd>
                </div>
                <div className="flex flex-wrap items-center gap-x-1.5">
                  <dt className="inline-flex items-center gap-1.5 text-muted"><Trophy size={16} aria-hidden="true" className="text-gold" /> Punts</dt>
                  <dd className="font-bold">{person.points}</dd>
                </div>
              </dl>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
