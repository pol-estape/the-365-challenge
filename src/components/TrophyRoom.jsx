import { Award, Castle, Crown, Flag, Flame, Layers, Medal, RotateCcw, ShieldCheck, Swords, Timer, Trophy } from 'lucide-react'

const catalog = [
  ['Primera sang', Flag, () => 'Aconsegueix la primera conquesta.'],
  ['Conqueridor', Crown, (n = 5) => n === 1 ? 'Mantén una corona.' : `Mantén ${n} corones alhora.`],
  ['Fortalesa', Castle, (_, own) => `Conserva totes les corones pròpies (${own || 3}) durant 90 dies seguits.`],
  ['Destronador', Swords, (n = 3) => `Conquereix ${n === 1 ? 'un repte' : n + ' reptes'} d’una mateixa persona.`],
  ['Invicte', Flame, () => 'Guanya cinc duels seguits, sense empats.'],
  ['La revenja', RotateCcw, () => 'Recupera una corona que havies perdut.'],
  ['Multidisciplinari', Layers, (n = 3) => `Conquereix reptes de ${n === 1 ? 'la categoria disponible' : n + ' categories diferents'}.`],
  ['Llarga vida al rei', Timer, () => 'Conserva una mateixa corona durant 100 dies seguits.'],
  ['Àrbitre', ShieldCheck, () => 'Valida deu resultats diferents que siguin oficials.'],
  ['Col·leccionista', Trophy, (n = 10) => `Conquereix ${n === 1 ? 'un repte' : n + ' reptes diferents'}.`],
  ['Perseverant', Award, () => 'Després de cinc intents validats sense èxit, conquereix el mateix repte.'],
]

export default function TrophyRoom({ medals, own, league }) {
  const count = Object.values(medals).filter((m) => m.earned_at).length
  return (
    <section id="trofeus" className="my-7 scroll-mt-4">
      <h2 className="flex items-center gap-2 font-display text-xl font-bold">
        <Medal className="text-gold" aria-hidden="true" /> Sala de trofeus
        <span className="category-tag">{count} / {catalog.length}</span>
      </h2>
      <p className="mt-2 mb-4 text-sm text-muted">El millor progrés de l’edició. Els trofeus no donen punts.</p>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {catalog.map(([name, Icon, description],index) => {
          const { earned_at: date, progress, goal } = medals[name] ?? { progress: 0, goal: [1,5,90,3,5,1,3,100,10,10,1][index] }
          const days = name === 'Fortalesa' || name === 'Llarga vida al rei'
          return (
            <li className={`panel flex gap-3 p-4 ${date ? 'border-amber-300 bg-amber-50/60' : ''}`} key={name}>
              <span className={date ? 'icon-tile size-11 medal-earned' : 'icon-tile tone-blue size-11'}><Icon aria-hidden="true" size={22} /></span>
              <div className="flex min-w-0 flex-1 flex-col">
                <h3 className="font-bold">{name}</h3>
                <p className="mt-1 mb-3 flex-1 text-sm text-muted">{league && name === 'Multidisciplinari' ? 'Guanya un bronze, una plata i un or.' : description(goal || undefined, own)}</p>
                {date ? <p className="text-xs font-bold text-gold">Aconseguida · <time dateTime={date}>{new Date(date).toLocaleDateString('ca', { timeZone: 'Europe/Madrid' })}</time></p> :
                  <div className="text-xs font-semibold text-muted">
                    {goal && (own || name !== 'Fortalesa') ? <>
                      <span className="flex justify-between gap-2"><span>Bloquejada</span>{progress} / {goal}{days && ' dies'}</span>
                      <progress className="mt-2 block h-1.5 w-full accent-accent" aria-label={name} value={progress} max={goal} />
                    </> : 'Bloquejada · Falten reptes'}
                  </div>}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
