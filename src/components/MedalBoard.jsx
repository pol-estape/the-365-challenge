import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Crown, Medal, Users } from 'lucide-react'
import { tierLabels, tierValues, tierColors } from '../data/medals.js'
import { useCompetition } from '../hooks/useCompetition.js'
import GameForm from './GameForm.jsx'
import { ParticipantLink } from './Avatar.jsx'

export const openMatch = (game) => ['pending', 'accepted'].includes(game.status)

export function Appointment({ game, medal, crown }) {
  return (
    <GameForm
      action="league_match"
      submit={game ? 'Envia la nova proposta' : 'Desafia per la ' + (crown ? 'corona' : 'medalla')}
      params={(form) => ({
        operation: game ? 'offer' : 'request',
        game: game?.id,
        target: medal?.id,
        for_crown: crown,
        meeting: form.get('meeting'),
        venue: form.get('venue'),
      })}
    >
      <label>
        Dia i hora peninsular
        <input name="meeting" type="datetime-local" required />
      </label>
      <label>
        Lloc
        <input name="venue" maxLength={200} required defaultValue={game?.place} />
      </label>
    </GameForm>
  )
}

function MedalSlot({ person, value, medal, showLeader }) {
  const { league, me, role, season, participantById, participants } = useCompetition()
  const planning = league && !season.active && !season.closed
  const canEdit = planning && (person.id === me.id || role === 'admin')
  const missing = participants.filter((p) => !medal?.votes.includes(p.id))
  const holders = league?.awards.filter((a) => a.medal === medal?.id) ?? []
  const crown = person.id === me.id || holders.some((a) => a.winner === me.id)
  const rival = crown ? medal?.champion : person.id
  const pending = league?.matches.some((g) => openMatch(g) && g.medal === medal?.id && g.challenger === me.id)
  return (
    <article aria-label={person.name + ' · ' + tierLabels[value]} className="panel min-w-0 overflow-hidden">
      <div className={'flex items-center gap-2 border-t-4 px-4 py-3 text-sm font-bold ' + tierColors[value]}>
        <Medal size={20} aria-hidden="true" />
        {tierLabels[value]} <span className="ml-auto">{value} punts</span>
      </div>
      <div className="grid gap-3 p-4 text-sm">
        {showLeader && <ParticipantLink person={person} size="size-7" />}
        <h3 className="text-lg font-bold">
          {medal ? (
            <Link className="hover:text-accent" to={'/reptes/' + medal.id}>
              {medal.title}
            </Link>
          ) : (
            'Per assignar'
          )}
        </h3>
        {medal && (
          <>
            <p className="flex items-center gap-2">
              <Crown size={17} className="text-gold" aria-hidden="true" /> Campió ·{' '}
              {participantById[medal.champion].name}
            </p>
            <details>
              <summary className="text-link cursor-pointer">Normes de l’activitat</summary>
              <p className="mt-2 whitespace-pre-wrap">{medal.rules}</p>
            </details>
            {missing.length ? (
              <p>Falta l’aprovació de {missing.map((p) => p.name).join(', ')}.</p>
            ) : (
              <p className="text-emerald-800">Aprovada per tot el grup</p>
            )}
            {planning && !medal.votes.includes(me.id) && (
              <GameForm
                action="league_vote"
                submit="Aprovo l’activitat i les normes"
                params={() => ({ target: medal.id })}
              />
            )}
            {holders.length > 0 && (
              <p>
                Medallistes ·{' '}
                {holders
                  .map((a) => participantById[a.winner].name + (a.first_bonus ? ' (FIRST)' : ''))
                  .join(', ')}
              </p>
            )}
            {season.active &&
              !missing.length &&
              rival !== me.id &&
              (pending ? (
                <Link to="/duels" className="text-link">
                  Veure el duel pendent
                </Link>
              ) : (
                <details>
                  <summary className="text-link cursor-pointer">
                    Desafia {participantById[rival].name} per la {crown ? 'corona' : 'medalla'}
                  </summary>
                  <Appointment medal={medal} crown={crown} />
                </details>
              ))}
          </>
        )}
        {canEdit && (
          <details>
            <summary className="text-link cursor-pointer">
              {medal ? 'Modifica la proposta' : 'Proposa una activitat'}
            </summary>
            <GameForm
              action="league_medal"
              submit="Desa i aprova"
              params={(form) => ({
                owner_id: person.id,
                points: value,
                activity: form.get('title'),
                instructions: form.get('rules'),
              })}
            >
              {medal && <p>Els canvis reinicien les aprovacions.</p>}
              <label>
                Activitat
                <input required name="title" defaultValue={medal?.title} maxLength={100} />
              </label>
              <label>
                Normes i criteri de victòria
                <textarea required name="rules" defaultValue={medal?.rules} maxLength={5000} />
              </label>
            </GameForm>
          </details>
        )}
      </div>
    </article>
  )
}

function searchKey(value) {
  return value
    .trim()
    .toLocaleLowerCase('ca')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
}

export default function MedalBoard({ leaderId, challengeId }) {
  const { participants, participantById, league, me, season } = useCompetition()
  const [params, setParams] = useSearchParams()
  const planning = league && !season.active && !season.closed && !leaderId && !challengeId
  const needsVote = planning && params.get('pendent') === '1'
  const [group, setGroup] = useState('participant')
  const [filter, setFilter] = useState('')
  const [query, setQuery] = useState('')
  const [tier, setTier] = useState(0)
  const isDetail = Boolean(leaderId || challengeId)
  const byMetal = !isDetail && group === 'metal'
  const search = searchKey(query)
  const medals = new Map(league?.medals.map((m) => [m.leader + ':' + m.value, m]))
  const slots = participants
    .filter((p) => (!leaderId || p.id === leaderId) && (!filter || p.id === filter))
    .flatMap((person) =>
      tierValues.map((value) => ({
        person,
        value,
        medal: medals.get(person.id + ':' + value),
      })),
    )
    .filter(({ person, value, medal }) => {
      if (needsVote && (!medal || medal.votes.includes(me.id))) return false
      if (challengeId) return medal?.id === challengeId
      const text = [
        person.name,
        medal?.title,
        participantById[medal?.champion]?.name,
        tierLabels[value],
      ].join(' ')
      return (!tier || tier === value) && searchKey(text).includes(search)
    })
  const groups = byMetal ? tierValues : participants.map((p) => p.id)
  return (
    <>
      {!isDetail && (
        <section aria-label="Organitza els reptes" className="panel mb-6 grid gap-3 p-4">
          <div className="flex flex-wrap justify-between gap-3">
            <div className="flex gap-1 rounded-xl bg-field p-1" role="group" aria-label="Agrupa els reptes">
              {[
                [Users, 'participant', 'Per participant'],
                [Medal, 'metal', 'Per medalla'],
              ].map(([Icon, id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={group === id}
                  className="flex items-center gap-1.5 rounded-lg px-2 py-2 text-sm font-semibold text-muted aria-pressed:bg-accent aria-pressed:text-white sm:px-3"
                  onClick={() => setGroup(id)}
                >
                  <Icon aria-hidden="true" className="hidden sm:block" size={16} />
                  {label}
                </button>
              ))}
            </div>
            <div role="group" aria-label="Tipus de medalla" className="flex flex-wrap gap-1.5">
              {[0, ...tierValues].map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={tier === v}
                  className="rounded-lg border border-line px-3 py-2 text-sm font-semibold aria-pressed:border-accent aria-pressed:bg-red-50 aria-pressed:text-accent"
                  onClick={() => setTier(v)}
                >
                  {tierLabels[v] ?? 'Tots'}
                </button>
              ))}
            </div>
          </div>
          {planning && (
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input type="checkbox" className="size-4 accent-accent" checked={needsVote}
                onChange={(e) => setParams(e.target.checked ? { pendent: '1' } : {})} />
              Només propostes que em falten per votar
            </label>
          )}
          <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
            <input
              type="search"
              className="field min-w-0 p-2 text-sm"
              value={query}
              aria-label="Cerca un repte"
              placeholder="Repte, líder o campió"
              onChange={(e) => setQuery(e.target.value)}
            />
            <select
              aria-label="Filtra per líder"
              className="field min-w-0 p-2 text-sm"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="">Tots els líders</option>
              {participants.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
          </div>
        </section>
      )}
      {!slots.length && (
        <p role="status" className="game-panel">
          {needsVote && !league.medals.some((m) => !m.votes.includes(me.id))
            ? 'Has votat totes les propostes disponibles.'
            : 'Cap repte coincideix amb la cerca.'}
        </p>
      )}
      {groups.map((key) => {
        const entries = slots.filter((s) => (byMetal ? s.value : s.person.id) === key)
        if (!entries.length) return null
        return (
          <section
            key={key}
            className="mb-7 grid min-w-0 gap-3"
            aria-label={byMetal ? tierLabels[key] : participantById[key].name}
          >
            <h2 className="flex items-center gap-3 text-lg font-bold">
              {byMetal ? (
                <>
                  <Medal className="text-gold" aria-hidden="true" />
                  {tierLabels[key]}
                </>
              ) : (
                <>
                  <ParticipantLink person={participantById[key]} />
                  {key === me.id && <span className="category-tag">Tu</span>}
                </>
              )}
              <span className="h-px flex-1 bg-line" aria-hidden="true" />
            </h2>
            <div className={challengeId ? 'grid gap-3' : 'grid gap-3 md:grid-cols-3'}>
              {entries.map((s) => (
                <MedalSlot key={s.medal?.id ?? s.person.id + '-' + s.value} {...s} showLeader={byMetal} />
              ))}
            </div>
          </section>
        )
      })}
    </>
  )
}
