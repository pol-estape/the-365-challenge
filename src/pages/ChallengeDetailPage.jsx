import { ArrowLeft, Crown, Flag, ScrollText, Swords, Target } from 'lucide-react'
import { Link, useParams } from 'react-router'
import ActivityList from '../components/ActivityList.jsx'
import { ParticipantLink } from '../components/Avatar.jsx'
import { CategoryTag } from '../components/ChallengeCard.jsx'
import PageHeading from '../components/PageHeading.jsx'
import NotFoundPage from './NotFoundPage.jsx'
import { useCompetition } from '../hooks/useCompetition.js'
import { formatRecord } from '../utils/competition.js'

export default function ChallengeDetailPage() {
  const { activity, challengeById, participantById } = useCompetition()
  const { challengeId } = useParams()
  const challenge = Object.hasOwn(challengeById, challengeId) ? challengeById[challengeId] : undefined
  if (!challenge) return <NotFoundPage title="No hem trobat aquest repte" to="/reptes" label="Torna als reptes" />

  const champion = participantById[challenge.championId]
  const owner = participantById[challenge.ownerId]
  const events = activity.filter((event) => event.challengeId === challenge.id)
  const duel = challenge.kind === 'duel'

  return (
    <>
      <Link to="/reptes" className="text-link mb-4"><ArrowLeft size={16} aria-hidden="true" /> Tots els reptes</Link>
      <PageHeading icon={Swords} title={challenge.title} description={challenge.description} />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-5">
          <section className="panel p-5 sm:p-6">
            <CategoryTag categoryId={challenge.categoryId} />
            <h2 className="mt-4 text-sm font-semibold text-muted">{duel ? 'Modalitat' : 'Rècord vigent'}</h2>
            <p className="mt-1 font-display text-4xl font-extrabold text-gold tabular-nums sm:text-5xl">{formatRecord(challenge.record, challenge.unit)}</p>
            <p className="mt-2 flex items-center gap-2 text-sm text-muted">
              <Target size={16} aria-hidden="true" />
              {duel ? 'Cal vèncer el campió vigent.' : challenge.higherIsBetter ? 'Guanya la marca més alta.' : 'Guanya la marca més baixa.'}
            </p>
            <dl className="mt-5 grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
              <div>
                <dt className="mb-2 flex items-center gap-2 text-sm text-gold"><Crown size={16} aria-hidden="true" /> Campió vigent</dt>
                <dd><ParticipantLink person={champion} showUsername /></dd>
              </div>
              <div>
                <dt className="mb-2 flex items-center gap-2 text-sm text-muted"><Flag size={16} aria-hidden="true" /> Propietari original</dt>
                <dd><ParticipantLink person={owner} showUsername /></dd>
              </div>
            </dl>
          </section>
          <section className="panel p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-xl font-bold"><ScrollText size={20} aria-hidden="true" className="text-gold" /> Condicions del repte</h2>
            <p className="mt-3 leading-relaxed text-muted">{challenge.rules}</p>
            {!duel && <p className="mt-4 text-sm text-muted">Marca inicial <strong className="ml-1 text-ink">{formatRecord(challenge.initialRecord, challenge.unit)}</strong></p>}
          </section>
        </div>
        <section className="panel min-w-0" aria-labelledby="evolucio">
          <h2 id="evolucio" className="border-b border-line px-5 py-4 font-display text-xl font-bold">{duel ? 'Canvis de campió' : 'Evolució del rècord'}</h2>
          <ActivityList events={events} emptyMessage={duel ? 'Encara no hi ha canvis de campió.' : 'La marca inicial continua vigent.'} />
        </section>
      </div>
    </>
  )
}
