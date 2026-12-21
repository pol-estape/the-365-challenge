import { ArrowUpRight, Crown, Dumbbell, Gamepad2, Target } from 'lucide-react'
import { Link } from 'react-router'
import { ParticipantLink } from './Avatar.jsx'
import { useCompetition } from '../hooks/useCompetition.js'
import { formatRecord } from '../utils/competition.js'

const categoryIcons = { esport: Dumbbell, videojocs: Gamepad2, habilitat: Target }

export function CategoryTag({ categoryId }) {
  const { categoryById } = useCompetition()
  const category = categoryById[categoryId]
  const Icon = Object.hasOwn(categoryIcons, categoryId) ? categoryIcons[categoryId] : Target
  return (
    <span className={`category-tag tone-${category.color}`}>
      <Icon aria-hidden="true" size={14} />
      {category.name}
    </span>
  )
}

export default function ChallengeCard({ challenge }) {
  const { participantById } = useCompetition()
  return (
    <article className="panel hover-panel flex h-full flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <CategoryTag categoryId={challenge.categoryId} />
        <Link to={`/reptes/${challenge.id}`} className="arrow-link" aria-label={`Obre el repte ${challenge.title}`}>
          <ArrowUpRight aria-hidden="true" size={19} />
        </Link>
      </div>
      <h2 className="mt-4 font-display text-xl leading-tight font-bold">
        <Link to={`/reptes/${challenge.id}`} className="hover:text-accent">{challenge.title}</Link>
      </h2>
      <p className="mt-1 mb-4 flex-1 text-sm leading-relaxed text-muted">{challenge.description}</p>
      <div className="mb-4 flex items-center justify-between gap-3 rounded-lg bg-field px-3 py-2.5">
        <span className="text-xs font-semibold text-muted">{challenge.kind === 'duel' ? 'Modalitat' : 'Rècord vigent'}</span>
        <span className="font-display text-lg font-bold text-gold tabular-nums">{formatRecord(challenge.record, challenge.unit)}</span>
      </div>
      <dl className="grid gap-3 border-t border-line pt-4 min-[350px]:grid-cols-2">
        <div>
          <dt className="mb-1.5 text-xs text-muted">Propietari original</dt>
          <dd><ParticipantLink person={participantById[challenge.ownerId]} size="size-7 text-[10px]" /></dd>
        </div>
        <div>
          <dt className="mb-1.5 flex items-center gap-1 text-xs text-gold"><Crown size={13} aria-hidden="true" /> Campió vigent</dt>
          <dd><ParticipantLink person={participantById[challenge.championId]} size="size-7 text-[10px]" /></dd>
        </div>
      </dl>
    </article>
  )
}
