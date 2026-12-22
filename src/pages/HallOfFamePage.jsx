import { useEffect, useState } from 'react'
import { Trophy } from 'lucide-react'
import PageHeading from '../components/PageHeading.jsx'
import { useCompetition } from '../hooks/useCompetition.js'
import { loadArchive } from '../services/competition.js'
import { formatRecord } from '../utils/competition.js'

function Edition({ year }) {
  const competition = useCompetition()
  const isCurrentSeason = competition.season.year === year
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    if (isCurrentSeason) return
    const controller = new AbortController()
    setFailed(false)
    loadArchive(year, controller.signal, competition.seasons.find(s => s.year === year)?.medal_league).then((archive) => {
      if (!controller.signal.aborted) setData(archive)
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true)
    })
    return () => controller.abort()
  }, [year, retry, isCurrentSeason])

  const archive = isCurrentSeason ? {
    leaderboard: competition.leaderboard,
    challenges: competition.currentChallenges,
    events: competition.activity,
    insights: competition.insights, league: competition.league,
  } : data

  if (!isCurrentSeason && failed) return <p role="alert" className="game-panel">No s’ha pogut llegir el palmarès.
    <button type="button" className="text-link" onClick={() => setRetry(retry + 1)}>Torna-ho a provar</button>
  </p>
  if (!archive) return <p role="status">Carregant l’edició…</p>
  const { leaderboard, challenges, events, insights } = archive
  if (!leaderboard.length || !challenges.length) return <p className="game-panel">Aquesta edició no té reptes classificables.</p>
  const name = (id) => leaderboard.find((p) => p.id === id)?.name
  const winners = leaderboard.filter((p) => Number(p.position) === 1)
  if (!winners.length) return <p className="game-panel">Falten dades de la classificació final.</p>
  const records = challenges.filter((c) => c.kind === 'record')
  const captures = events.filter((e) => e.is_conquest)
  const most = Math.max(...leaderboard.map((p) => p.conquests))
  const longest = Math.max(...insights.map((p) => p.longest_reign))
  const awards = insights.map((p) => ({
    id: p.participant_id, names: Object.keys(p.medals).filter((key) => p.medals[key].earned_at),
  })).filter((p) => p.names.length).sort((a, b) => b.names.length - a.names.length)
  return <>
    <section className="game-panel mb-5">
      <p className="text-base font-bold text-gold">Victòria general · {winners.map((p) => p.name).join(', ')} · {winners[0].points} punts</p>
      <h2>Classificació final de {year}</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-right tabular-nums">
          <thead className="text-xs text-muted"><tr><th scope="col" className="text-left">Posició</th><th scope="col">Corones</th><th scope="col">Conquestes</th><th scope="col">Punts</th></tr></thead>
          <tbody className="divide-y divide-line">{leaderboard.map((p) => <tr key={p.id}>
            <th scope="row" className="py-2 text-left"><span className={`rank rank-${p.position} mr-2`}>{p.position}</span>{p.name}</th>
            <td>{p.crowns}</td><td>{p.conquests}</td><td className="font-bold">{p.points}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </section>
    <div className="grid items-start gap-5 md:grid-cols-2">
      <section className="game-panel">
        <h2>Principals conquestes</h2>
        {!captures.length ? <p>Cap conquesta.</p> : <>
          <p>Més conquestes · {leaderboard.filter((p) => Number(p.conquests) === most).map((p) => p.name).join(', ')} ({most})</p>
          <ul className="space-y-2">{captures.map((e) => <li key={e.id}>
            <strong>{name(e.participant_id)}</strong> · {challenges.find((c) => c.id === e.challenge_id)?.title} de {name(e.owner_id)}
          </li>)}</ul>
        </>}
      </section>
      <section className="game-panel">
        <h2>Medalles i reconeixements</h2>
        {longest > 0 && <p>Regnat més llarg · {insights.filter((p) => p.longest_reign === longest).map((p) => name(p.participant_id)).join(', ')} · {longest} dies</p>}
        {awards.length ? awards.map((p) => <p key={p.id}><strong>{name(p.id)}</strong> · {p.names.join(', ')}</p>) : <p>Cap medalla aconseguida.</p>}
      </section>
      {archive.league ? <section className="game-panel">
        <h2>Campions finals</h2>
        {challenges.map(c => <p key={c.id}><strong>{c.title}</strong> · {name(c.champion)} · KING</p>)}
      </section> : <section className="game-panel">
        <h2>Rècords finals</h2>
        {records.length ? records.map((c) => <p key={c.id}><strong>{c.title}</strong> · {name(c.champion_id)} · {formatRecord(c.record, c.unit)}</p>) : <p>No hi ha reptes mesurables.</p>}
      </section>}
    </div>
  </>
}

export default function HallOfFamePage() {
  const { seasons, season } = useCompetition()
  const closed = seasons.filter((s) => (s.medal_league === false && s.year <= 2026) || s.ends_on < s.today || (s.year === season.year && season.closed))
  const [selection, setSelection] = useState(null)
  const year = closed.find((s) => s.year === selection)?.year ?? closed[0]?.year
  return <>
    <PageHeading icon={Trophy} title="Palmarès" description="Guanyadors, rècords i reconeixements de les teves edicions finalitzades." />
    {!year ? <p className="game-panel">Encara no tens cap edició finalitzada. Quan es tanqui la temporada, hi trobaràs la classificació definitiva.</p> : <>
      <label className="mb-5 flex items-center gap-3 text-sm font-bold">Edició
        <select className="field p-2" value={year} onChange={(e) => setSelection(Number(e.target.value))}>
          {closed.map((s) => <option key={s.year} value={s.year}>{s.year}</option>)}
        </select>
      </label>
      <Edition key={year} year={year} />
    </>}
  </>
}
