import { ArrowRight, Crown, History } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { ParticipantLink } from '../components/Avatar.jsx'
import PageHeading from '../components/PageHeading.jsx'
import { useCompetition } from '../hooks/useCompetition.js'
import { formatDate, formatRecord } from '../utils/competition.js'

export default function HistoryPage() {
  const { participants, challengeById, conquestHistory, participantById } = useCompetition()
  const [participantId, setParticipantId] = useState('')
  const results = participantId ? conquestHistory.filter((event) => event.participantId === participantId) : conquestHistory

  return (
    <>
      <PageHeading icon={History} title="Historial de conquestes" description="Segueix el recorregut de cada corona, de la primera conquesta fins a l’última." />

      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <p role="status" className="text-sm text-muted">{results.length === 1 ? '1 conquesta' : `${results.length} conquestes`}</p>
        <label className="text-sm font-semibold text-muted">
          Nou campió
          <select value={participantId} onChange={(event) => setParticipantId(event.target.value)} className="field mt-1.5 block min-w-44 px-3 py-2.5 text-ink">
            <option value="">Tots els participants</option>
            {participants.map((person) => <option value={person.id} key={person.id}>{person.name}</option>)}
          </select>
        </label>
      </div>

      {results.length ? (
        <ol className="panel divide-y divide-line">
          {results.map((event) => {
            const challenge = challengeById[event.challengeId]
            return (
              <li key={event.id} className="grid gap-3 p-4 sm:p-5 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.5fr)_auto] md:items-center md:gap-5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="icon-tile size-9"><Crown size={18} aria-hidden="true" /></span>
                  <div className="min-w-0">
                    <Link to={`/reptes/${challenge.id}`} className="font-display font-bold hover:text-accent">{challenge.title}</Link>
                    <time dateTime={event.date} className="mt-0.5 block text-xs text-muted">{formatDate(event.date)}</time>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <div>
                    <span className="mb-1 block text-xs text-muted">Campió anterior</span>
                    <ParticipantLink person={participantById[event.previousChampionId]} size="size-7 text-[10px]" />
                  </div>
                  <ArrowRight size={15} aria-hidden="true" className="mt-4 shrink-0 text-muted" />
                  <div>
                    <span className="mb-1 block text-xs text-gold">Nou campió</span>
                    <ParticipantLink person={participantById[event.participantId]} size="size-7 text-[10px]" />
                  </div>
                </div>
                <div className="text-sm md:text-right">
                  <p className="text-xs text-muted">{challenge.kind === 'duel' ? 'Resultat' : 'Nou rècord'}</p>
                  <p className="mt-0.5 font-bold text-gold tabular-nums">{challenge.kind === 'duel' ? 'Victòria' : formatRecord(event.record, challenge.unit)}</p>
                  {challenge.kind !== 'duel' && <p className="mt-0.5 text-xs text-muted">Abans {formatRecord(event.previousRecord, challenge.unit)}</p>}
                </div>
              </li>
            )
          })}
        </ol>
      ) : <p className="panel p-6 text-muted">{participantId ? 'Aquest participant encara no ha conquerit cap corona.' : 'Encara no hi ha conquestes.'}</p>}
    </>
  )
}
