import { Crown, ShieldCheck, Swords, TrendingUp } from 'lucide-react'
import { Link } from 'react-router'
import { useCompetition } from '../hooks/useCompetition.js'
import { tierLabels } from '../data/medals.js'
import { formatDate, formatRecord } from '../utils/competition.js'

function description(event) {
  if (event.recovered) return ' ha recuperat la corona de '
  if (event.crown_changed) return ' ha robat la corona de '
  if (event.advanced) return ' ha millorat el rècord de '
  if (event.isConquest) return ' ha conquerit '
  if (event.duel_result === 'draw') return ' ha empatat el duel de '
  if (event.duel_result) return ' ha guanyat el duel de '
  return ' té un resultat validat a '
}

export default function ActivityList({ events, emptyMessage = 'Encara no hi ha activitat.' }) {
  const { participantById, challengeById, league } = useCompetition()
  if (!events.length) return <p className="px-5 py-6 text-sm text-muted">{emptyMessage}</p>

  return (
    <ol className="divide-y divide-line/80">
      {events.map((event) => {
        const participant = participantById[event.participantId]
        const challenge = challengeById[event.challengeId]
        const Icon = event.crown_changed
          ? Crown
          : event.duel_result
            ? Swords
            : event.advanced
              ? TrendingUp
              : ShieldCheck
        return (
          <li key={event.id} className="flex gap-3 px-4 py-4 sm:px-5">
            <span className={`icon-tile size-9 ${event.isConquest ? 'tone-gold' : 'tone-green'}`}>
              <Icon size={17} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-snug text-muted">
                <Link to={`/participants/${participant.id}`} className="font-bold text-ink hover:text-accent">
                  {participant.name}
                </Link>
                {description(event)}
                <Link to={`/reptes/${challenge.id}`} className="font-semibold text-accent hover:underline">
                  {challenge.title}
                </Link>
              </p>
              <p className="mt-1 text-xs text-muted">
                <time dateTime={event.date}>{formatDate(event.date)}</time>
                <span aria-hidden="true"> · </span>
                <span className="tabular-nums">
                  {event.duel_result
                    ? `Duel contra ${participantById[event.rival_id].name}`
                    : formatRecord(event.record, challenge.unit)}
                </span>
                {event.duelKind && (
                  <span>
                    {' '}
                    · {tierLabels[challenge.value]} ·{' '}
                    {event.duelKind === 'crown' ? 'Duel de corona' : 'Duel de medalla'}
                    {event.duel_result === 'defender' ? ' · Defensa guanyada' : ''}
                  </span>
                )}
                {event.crown_changed && !event.duel_result && ' · Nou rècord'}
                {event.isConquest && (
                  <strong className="ml-2 text-gold">
                    {league
                      ? 'Medalla +' +
                        (challenge.value +
                          (league.awards.find(
                            (a) => a.medal === event.challengeId && a.winner === event.participantId,
                          )?.first_bonus ?? 0))
                      : 'Conquesta +5'}
                  </strong>
                )}
                {event.crown_changed && <> · Abans, {participantById[event.previousChampionId].name}</>}
              </p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
