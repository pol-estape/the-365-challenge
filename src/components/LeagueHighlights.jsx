import { Link } from 'react-router'
import { Star } from 'lucide-react'
import { useCompetition } from '../hooks/useCompetition.js'
import { personalStats } from '../utils/statistics.js'
import ProfileStats from './ProfileStats.jsx'
import TrophyRoom from './TrophyRoom.jsx'
import ActivityList from './ActivityList.jsx'

export function LeagueProfile({ id }) {
  const competition = useCompetition()
  const stats = personalStats(competition, id)
  const { activity, league, me } = competition
  return (
    <>
      <div className="flex flex-wrap gap-4">
        <Link
          to={'/rivalitats?participant=' + id + (id === me.id ? '' : '&rival=' + me.id)}
          className="text-link"
        >
          Compara rivalitats
        </Link>
        <Link to="/palmares" className="text-link">
          Palmarès
        </Link>
      </div>
      <ProfileStats stats={stats} league />
      <TrophyRoom league medals={stats.medals} own={league.medals.filter((m) => m.leader === id).length} />
      <section className="panel">
        <h2 className="p-5 font-bold">Últims duels</h2>
        <ActivityList
          events={activity.filter((e) => [e.participantId, e.rival_id].includes(id)).slice(0, 6)}
        />
      </section>
    </>
  )
}

export function LeagueHighlights() {
  const { activity, league, leaderboard, insights } = useCompetition()
  const records = [
    ['Més medalles', (p) => p.medals],
    ['Més corones', (p) => p.crowns],
    ['Més victòries', (p) => activity.filter((e) => e.participantId === p.id).length],
    ['Més FIRST', (p) => league.awards.filter((a) => a.winner === p.id && a.first_bonus).length],
    ['Regnat més llarg en dies', (p) => insights.find((r) => r.participant_id === p.id).longest_reign],
    [
      'Més defenses guanyades',
      (p) => activity.filter((e) => e.participantId === p.id && e.duel_result === 'defender').length,
    ],
  ]
  return (
    <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
      <section className="game-panel">
        <h2 className="flex items-center gap-2">
          <Star fill="currentColor" className="text-gold" size={20} />
          Premis de l’edició
        </h2>
        {records.map(([label, score]) => {
          const high = Math.max(...leaderboard.map(score))
          return (
            <div key={label} className="flex justify-between gap-3 border-t border-line pt-3">
              <span>{label}</span>
              <strong className="text-right">
                {high > 0
                  ? leaderboard
                      .filter((p) => score(p) === high)
                      .map((p) => p.name)
                      .join(', ') +
                    ' · ' +
                    high
                  : '—'}
              </strong>
            </div>
          )
        })}
        <Link className="text-link" to="/rivalitats">
          Mapa de conquestes i rivalitats →
        </Link>
        <Link className="text-link" to="/palmares">
          Palmarès →
        </Link>
      </section>
      <section className="panel">
        <h2 className="p-5 text-xl font-bold">Activitat recent</h2>
        <ActivityList events={activity.slice(0, 6)} />
        <Link to="/historial" className="text-link p-5">
          Tot l’historial →
        </Link>
      </section>
    </div>
  )
}
