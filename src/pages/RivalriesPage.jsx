import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Swords } from 'lucide-react'
import PageHeading from '../components/PageHeading.jsx'
import ActivityList from '../components/ActivityList.jsx'
import { useCompetition } from '../hooks/useCompetition.js'
import { comparePlayers, conquestMap } from '../utils/statistics.js'

function ChallengeLinks({ ids }) {
  const { challengeById } = useCompetition()
  if (!ids.length) return <p className="text-muted">Cap conquesta.</p>
  return <ul className="grid gap-1">
    {ids.map((id) => <li key={id}><Link className="text-link" to={`/reptes/${id}`}>{challengeById[id].title}</Link></li>)}
  </ul>
}

function ConquestMap({ players }) {
  const { conquestHistory, participantById } = useCompetition()
  const [cell, setCell] = useState(null)
  const conquered = conquestMap(conquestHistory)
  const player = participantById[cell?.player]
  const owner = participantById[cell?.owner]
  return (
    <section className="game-panel mt-5">
      <h2>Mapa de conquestes</h2>
      <p className="text-muted">Cada fila és un conqueridor i cada columna, un propietari original. Selecciona una casella per veure els reptes.</p>
      <div className="overflow-x-auto pb-2">
        <table className="w-full border-separate border-spacing-1 text-center text-xs">
          <thead><tr>
            <th className="sticky left-0 min-w-18 bg-panel text-left">De ↓ a →</th>
            {players.map((p) => <th scope="col" className="min-w-14 px-1 pb-1" key={p.id}>{p.name}</th>)}
          </tr></thead>
          <tbody>{players.map((p) => <tr key={p.id}>
            <th scope="row" className="sticky left-0 min-w-18 bg-panel pr-2 text-left">{p.name}</th>
            {players.map((o) => {
              if (p.id === o.id) return <td key={o.id} className="text-muted">—</td>
              const n = conquered(p.id, o.id).length
              const active = player === p && owner === o
              return <td key={o.id}>
                <button type="button" aria-pressed={active} aria-label={`${p.name} contra ${o.name}, ${n} conquestes`}
                  className={`h-11 w-full rounded-lg font-bold ${active ? 'bg-accent text-white' : ['bg-field text-muted', 'bg-blue-100 text-accent', 'bg-blue-200 text-ink', 'bg-honey text-amber-950'][Math.min(n, 3)]}`}
                  onClick={() => setCell({ player: p.id, owner: o.id })}>{n}</button>
              </td>
            })}
          </tr>)}</tbody>
        </table>
      </div>
      <div aria-live="polite">
        {player && owner && <>
          <h3 className="mb-1 font-bold">{player.name} · Reptes de {owner.name}</h3>
          <ChallengeLinks ids={conquered(player.id, owner.id)} />
        </>}
      </div>
    </section>
  )
}

export default function RivalriesPage() {
  const { participants, me, activity } = useCompetition()
  const [params, setParams] = useSearchParams()
  const first = participants.find((p) => p.id === params.get('participant')) ?? me
  const rest = participants.filter((p) => p.id !== first.id)
  const second = rest.find((p) => p.id === params.get('rival')) ?? rest[0]
  const comparison = second && comparePlayers(activity, first.id, second.id)
  return <>
    <PageHeading icon={Swords} title="Rivalitats" description="Compara els resultats oficials de dos participants de l’edició." />
    {!second ? <p className="game-panel">Calen dos participants per comparar resultats.</p> : <>
      <section className="game-panel mb-5">
        <div className="game-form sm:grid-cols-2">
          {[first, second].map((p, index) => <label key={index}>{index ? 'Rival' : 'Participant'}
            <select value={p.id} onChange={(e) => {
              const next = e.target.value
              const other = index ? first.id : second.id
              const alternate = next === other ? p.id : other
              setParams(index ? { participant: alternate, rival: next } : { participant: next, rival: alternate })
            }}>
              {participants.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
            </select>
          </label>)}
        </div>
        <p className="text-center font-bold text-muted">Duels disputats · {comparison.left.games} · Empats · {comparison.left.draws}</p>
        <dl className="divide-y divide-line border-y border-line">
          {[['Victòries', 'won'], ['Derrotes', 'lost'], ['Corones robades al rival', 'stolen'], ['Reptes conquerits al rival', 'conquests']].map(([label, key]) =>
            <div className="grid grid-cols-[1fr_2fr_1fr] items-center py-2 text-center" key={key}>
              <dt className="col-start-2 row-start-1">{label}</dt>
              {[comparison.left, comparison.right].map((side) =>
                <dd key={side.id} className="text-lg font-bold text-accent">{key === 'conquests' ? side.conquests.length : side[key]}</dd>)}
            </div>)}
        </dl>
        <div className="grid grid-cols-2 gap-3">
          {[comparison.left, comparison.right].map((side, i) => <div key={side.id}>
            <h3 className="mb-2 font-bold">Conquestes de {i ? second.name : first.name}</h3>
            <ChallengeLinks ids={side.conquests} />
          </div>)}
        </div>
      </section>
      <section className="panel">
        <h2 className="border-b border-line px-5 py-4 text-xl font-bold">Últims enfrontaments</h2>
        <ActivityList events={comparison.recent} emptyMessage="Encara no s’han enfrontat." />
      </section>
      <ConquestMap players={participants} />
    </>}
  </>
}
