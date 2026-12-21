import { Crown, TrendingUp } from 'lucide-react'
import { Link } from 'react-router'
import { useCompetition } from '../hooks/useCompetition.js'
import { formatDate, formatRecord } from '../utils/competition.js'

export default function ActivityList({ events, emptyMessage = 'Encara no hi ha activitat.' }) {
  const { participantById, challengeById } = useCompetition()
  if (!events.length) return <p className="px-5 py-6 text-sm text-muted">{emptyMessage}</p>

  return (
    <ol className="divide-y divide-line/80">
      {events.map((event) => {
        const participant = participantById[event.participantId]
        const challenge = challengeById[event.challengeId]
        const Icon = event.isConquest ? Crown : TrendingUp
        return (
          <li key={event.id} className="flex gap-3 px-4 py-4 sm:px-5">
            <span className={`icon-tile size-9 ${event.isConquest ? 'tone-gold' : 'tone-green'}`}>
              <Icon size={17} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-snug text-muted">
                <Link to={`/participants/${participant.id}`} className="font-bold text-ink hover:text-accent">{participant.name}</Link>
                {event.isConquest ? ' ha conquerit ' : ' ha millorat el rècord de '}
                <Link to={`/reptes/${challenge.id}`} className="font-semibold text-accent hover:underline">{challenge.title}</Link>
              </p>
              <p className="mt-1 text-xs text-muted">
                <time dateTime={event.date}>{formatDate(event.date)}</time>
                <span aria-hidden="true"> · </span>
                <span className="tabular-nums">{formatRecord(event.record, challenge.unit)}</span>
              </p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
