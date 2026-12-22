import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Swords } from 'lucide-react'
import PageHeading from '../components/PageHeading.jsx'
import ActivityList from '../components/ActivityList.jsx'
import { useCompetition } from '../hooks/useCompetition.js'
import { comparePlayers, conquestMap, duelVictoryMap } from '../utils/statistics.js'

function ChallengeLinks({ ids }) {
  const { challengeById } = useCompetition()
  if (!ids.length) return <p className="text-muted">Cap conquesta.</p>
  return (
    <ul className="grid gap-1">
      {ids.map((id) => (
        <li key={id}>
          <Link className="text-link" to={`/reptes/${id}`}>
            {challengeById[id].title}
          </Link>
        </li>
      ))}
    </ul>
  )
}

function ConquestMap({ players }) {
  const { league, activity, conquestHistory, participantById } = useCompetition()
  const [cell, setCell] = useState(null)
  const [kind, setKind] = useState('all')
  const archive = !league && kind === 'original'
  const conquered = archive ? conquestMap(conquestHistory) : duelVictoryMap(activity, kind)
  const filters = league
    ? [
        ['all', 'Tots els duels'],
        ['medal', 'Medalla'],
        ['crown', 'Corona'],
      ]
    : [
        ['all', 'Tots els duels'],
        ['original', 'Reptes conquerits'],
      ]
  const player = participantById[cell?.player]
  const opponent = participantById[cell?.opponent]
  return (
    <section className="game-panel mb-5">
      <h2>Mapa de conquestes</h2>
      <div role="group" aria-label="Tipus de duel" className="flex flex-wrap gap-2">
        {filters.map(([id, label]) => (
          <button
            type="button"
            key={id}
            onClick={() => setKind(id)}
            aria-pressed={kind === id}
            className="rounded-lg border border-line px-3 py-2 font-semibold text-muted aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-white"
          >
            {label}
          </button>
        ))}
      </div>
      <p className="text-muted">
        {archive
          ? 'Cada fila mostra els reptes conquerits a cada propietari original.'
          : 'Cada fila mostra les victòries contra el rival de cada columna. Compten tots els duels validats, incloses les defenses. Tria una casella per veure els enfrontaments.'}
      </p>
      <div className="overflow-x-auto pb-2">
        <table className="w-full border-separate border-spacing-1 text-center text-xs">
          <thead>
            <tr>
              <th className="sticky left-0 min-w-18 bg-panel text-left">
                {archive ? 'De ↓ a →' : 'Guanya ↓'}
              </th>
              {players.map((p) => (
                <th scope="col" className="min-w-14 px-1 pb-1" key={p.id}>
                  {p.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {players.map((p) => (
              <tr key={p.id}>
                <th scope="row" className="sticky left-0 min-w-18 bg-panel pr-2 text-left">
                  {p.name}
                </th>
                {players.map((o) => {
                  if (p.id === o.id)
                    return (
                      <td key={o.id} className="text-muted">
                        —
                      </td>
                    )
                  const n = conquered(p.id, o.id).length
                  const active = player === p && opponent === o
                  return (
                    <td key={o.id}>
                      <button
                        type="button"
                        aria-pressed={active}
                        aria-label={`${p.name} contra ${o.name}, ${n} ${archive ? (n === 1 ? 'conquesta' : 'conquestes') : n === 1 ? 'victòria' : 'victòries'}`}
                        className={`h-11 w-full rounded-lg font-bold ${active ? 'bg-accent text-white' : ['bg-field text-muted', 'bg-red-100 text-accent', 'bg-red-200 text-ink', 'bg-honey text-amber-950'][Math.min(n, 3)]}`}
                        onClick={() => setCell({ player: p.id, opponent: o.id })}
                      >
                        {n}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div aria-live="polite">
        {player && opponent && (
          <>
            <h3 className="mb-1 font-bold">
              {player.name} · {archive ? 'Reptes de' : 'Victòries contra'} {opponent.name}
            </h3>
            {archive ? (
              <ChallengeLinks ids={conquered(player.id, opponent.id)} />
            ) : (
              <ActivityList
                events={conquered(player.id, opponent.id)}
                emptyMessage="Cap victòria amb aquest filtre."
              />
            )}
          </>
        )}
      </div>
    </section>
  )
}

export default function RivalriesPage() {
  const { participants, me, activity, league } = useCompetition()
  const [params, setParams] = useSearchParams()
  const [mapFirst] = useState(() => !params.has('participant'))
  const first = participants.find((p) => p.id === params.get('participant')) ?? me
  const rest = participants.filter((p) => p.id !== first.id)
  const second = rest.find((p) => p.id === params.get('rival')) ?? rest[0]
  const comparison = second && comparePlayers(activity, first.id, second.id)
  return (
    <>
      <PageHeading
        compact
        icon={Swords}
        title="Rivalitats"
        description="Compara els resultats oficials de dos participants de l’edició."
      />
      {!second ? (
        <p className="game-panel">Calen dos participants per comparar resultats.</p>
      ) : (
        <>
          {mapFirst && <ConquestMap players={participants} />}
          <section className="game-panel mb-5">
            <h2>Comparativa de rivals</h2>
            <div className="game-form sm:grid-cols-2">
              {[first, second].map((p, index) => (
                <label key={index}>
                  {index ? 'Rival' : 'Participant'}
                  <select
                    value={p.id}
                    onChange={(e) => {
                      const next = e.target.value
                      const other = index ? first.id : second.id
                      const alternate = next === other ? p.id : other
                      setParams(
                        index
                          ? { participant: alternate, rival: next }
                          : { participant: next, rival: alternate },
                      )
                    }}
                  >
                    {participants.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.name}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <p className="text-center font-bold text-muted">
              Duels disputats · {comparison.left.games}
              {!league && ' · Empats · ' + comparison.left.draws}
            </p>
            <dl className="divide-y divide-line border-y border-line">
              {[
                ['Victòries', 'won'],
                ['Derrotes', 'lost'],
                ['Corones robades al rival', 'stolen'],
                [league ? 'Medalles guanyades al líder' : 'Reptes conquerits al rival', 'conquests'],
              ].map(([label, key]) => (
                <div className="grid grid-cols-[1fr_2fr_1fr] items-center py-2 text-center" key={key}>
                  <dt className="col-start-2 row-start-1">{label}</dt>
                  {[comparison.left, comparison.right].map((side) => (
                    <dd key={side.id} className="text-lg font-bold text-accent">
                      {key === 'conquests' ? side.conquests.length : side[key]}
                    </dd>
                  ))}
                </div>
              ))}
            </dl>
            <div className="grid grid-cols-2 gap-3">
              {[comparison.left, comparison.right].map((side, i) => (
                <div key={side.id}>
                  <h3 className="mb-2 font-bold">
                    {league ? 'Medalles' : 'Conquestes'} de {i ? second.name : first.name}
                  </h3>
                  <ChallengeLinks ids={side.conquests} />
                </div>
              ))}
            </div>
          </section>
          <section className="panel">
            <h2 className="border-b border-line px-5 py-4 text-xl font-bold">Últims enfrontaments</h2>
            <ActivityList events={comparison.recent} emptyMessage="Encara no s’han enfrontat." />
          </section>
          {!mapFirst && <ConquestMap players={participants} />}
        </>
      )}
    </>
  )
}
