import { useState } from 'react'
import { formatDate } from '../utils/competition.js'

function Trend({ history, field, title }) {
  const rank = field === 'position'
  const values = history.map((row) => Number(row[field]))
  const low = rank ? 1 : 0
  const high = Math.max(...values, low + 1)
  const start = Date.parse(history[0].day)
  const span = Date.parse(history.at(-1).day) - start
  const path = history.map(({ day }, i) => {
    const x = (Date.parse(day) - start) / span * 300
    const ratio = (values[i] - low) / (high - low)
    const y = 6 + (rank ? ratio : 1 - ratio) * 88
    return i ? `H${x} V${y}` : `M0 ${y}`
  }).join(' ')
  return (
    <figure>
      <figcaption className="flex justify-between gap-2 font-bold">{title}
        <span className={rank ? 'text-gold' : 'text-accent'}>{values[0]} → {values.at(-1)}</span>
      </figcaption>
      <div className="mt-3 grid grid-cols-[auto_1fr] gap-x-2 text-xs text-muted">
        <div className="flex flex-col justify-between"><span>{rank ? low : high}</span><span>{rank ? high : low}</span></div>
        <svg aria-hidden="true" className="h-28 w-full overflow-visible" viewBox="0 0 300 100" preserveAspectRatio="none">
          {[6, 50, 94].map((y) => <line key={y} x2="300" y1={y} y2={y} stroke="var(--color-line)" />)}
          <path d={path} fill="none" stroke={rank ? 'var(--color-gold)' : 'var(--color-accent)'} vectorEffect="non-scaling-stroke" strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="300" cy={6 + (rank ? values.at(-1) - low : high - values.at(-1)) * 88 / (high - low)} r="3" fill={rank ? 'var(--color-gold)' : 'var(--color-accent)'} />
        </svg>
        <div className="col-start-2 mt-1 flex justify-between"><span>{formatDate(history[0].day)}</span><span>{formatDate(history.at(-1).day)}</span></div>
      </div>
    </figure>
  )
}

export default function ProfileStats({ stats, league }) {
  const { history } = stats
  const [recent, setRecent] = useState(false)
  const series = recent ? history.slice(-7) : history
  const metrics = [
    ['Corones guanyades', stats.gained], ['Corones perdudes', stats.dropped],
    ['Dies de regnat acumulats', stats.reign_days], ['Regnat més llarg (dies)', stats.longest_reign],
    ['Intents registrats', stats.registered], ['Intents validats', stats.validated],
    ['Duels guanyats', stats.won], ['Duels perduts', stats.lost], ...(!league ? [['Empats', stats.draws]] : []),
    ['Victòries en duel', stats.rate == null ? '—' : stats.rate + ' %'],
  ]
  return (
    <section id="estadistiques" className="game-panel mb-5">
      <h2>Estadístiques personals</h2>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
        {metrics.map(([label, value]) => <div key={label}>
          <dt className="text-muted">{label}</dt><dd className="text-xl font-bold tabular-nums">{value}</dd>
        </div>)}
      </dl>
      <p className="text-xs text-muted">Se sumen els dies de cada corona. Els duels compten per als dos rivals{!league && ' i els empats entren al percentatge de victòries'}.</p>
      <h3 className="border-t border-line pt-4 text-lg font-bold">Evolució de la temporada</h3>
      {history.length < 2 ? <p className="text-muted">Encara no hi ha prou dies amb dades per mostrar l’evolució.</p> : <>
        {history.length > 7 && <label className="flex items-center gap-2 font-semibold">
          Període
          <select className="field p-2" value={recent ? 'recent' : 'all'} onChange={(e) => setRecent(e.target.value === 'recent')}>
            <option value="all">Tota la temporada</option>
            <option value="recent">Últims 7 dies amb dades</option>
          </select>
        </label>}
        <div className="grid gap-6 md:grid-cols-2">
          <Trend title="Punts" field="points" history={series} />
          <Trend title="Posició" field="position" history={series} />
        </div>
        <details>
          <summary className="cursor-pointer font-semibold text-accent">Valors per dia d’activitat</summary>
          <div className="overflow-x-auto">
            <table className="mt-2 w-full text-left tabular-nums">
              <thead><tr><th scope="col">Data</th><th scope="col">Punts</th><th scope="col">Posició</th></tr></thead>
              <tbody>{series.map((h) => <tr key={h.day}><td>{formatDate(h.day)}</td><td>{h.points}</td><td>{h.position}</td></tr>)}</tbody>
            </table>
          </div>
        </details>
      </>}
    </section>
  )
}
