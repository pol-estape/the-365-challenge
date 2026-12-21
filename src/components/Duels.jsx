import { Link } from 'react-router'
import { useCompetition } from '../hooks/useCompetition.js'
import GameForm from './GameForm.jsx'
import ResultForm from './ResultForm.jsx'

function RequestDuel({ challenge }) {
  const { me, participantById, season, conquestHistory, duels } = useCompetition()
  const pause = duels.find((d) => d.challenge_id === challenge.id && d.challenger_id === me.id && d.next_request_on > season.today)
  const conquered = conquestHistory.some((event) => event.challengeId === challenge.id && event.participantId === me.id)
  const rivals = [...new Set([challenge.championId, challenge.ownerId])].filter((id) =>
    id !== me.id && !(challenge.championId === me.id && conquered))
  if (!season.active || !rivals.length) return null
  if (pause) return <p className="text-muted">Pots tornar a desafiar en aquest repte a partir del {new Date(pause.next_request_on).toLocaleDateString('ca', { timeZone: 'UTC' })}.</p>

  return (
    <GameForm action="request_duel" submit="Sol·licita el duel" params={(form) => ({
      challenge: challenge.id, rival: form.get('rival'), proposed: form.get('proposed'),
    })}>
      <label>Rival<select name="rival">
        {rivals.map((id) => <option key={id} value={id}>{participantById[id].name} · {id === challenge.championId ? 'Campió' : 'Propietari original'}</option>)}
      </select></label>
      <label>Proposa una data<input type="date" name="proposed" required min={season.today} max={season.endsOn} /></label>
      {challenge.championId === me.id && <p className="font-bold text-gold">Si perds contra el propietari, també perds la corona.</p>}
      <p className="text-muted">El rival té 24 hores per acceptar. A partir de l’acceptació teniu una setmana per jugar. Si el termini venç, podeu fer una altra sol·licitud.</p>
    </GameForm>
  )
}

export default function Duels({ challenge }) {
  const { duels, me, participantById, challengeById, season } = useCompetition()
  const list = duels.filter((d) => [d.challenger_id, d.defender_id].includes(me.id)
    && (challenge ? d.challenge_id === challenge.id : !d.attempt_id && !d.expired))
  if (!challenge && !list.length) return null
  return (
    <section className="game-panel mb-4">
      <h2>{challenge ? 'Enfrontament directe' : 'Els meus duels oberts'}</h2>
      {challenge && <RequestDuel challenge={challenge} />}
      {list.map((d) => {
        const c = challengeById[d.challenge_id]
        const status = d.attempt_id ? 'Resultat registrat' : d.expired ? 'Termini vençut' : d.accepted_at ? 'Acceptat' : 'Pendent d’acceptació'
        return <article className="grid gap-3 border-t border-line pt-4" key={d.id}>
          <Link className="text-link" to={`/reptes/${c.id}`}>{c.title} · {participantById[d.challenger_id].name} contra {participantById[d.defender_id].name}</Link>
          <p>{status} · {new Date(d.scheduled_on).toLocaleDateString('ca', { timeZone: 'UTC' })}</p>
          {!d.attempt_id && !d.expired && <p className="text-muted">Termini · {new Date(d.deadline).toLocaleString('ca', { timeZone: 'Europe/Madrid' })} (Madrid)</p>}
          {challenge && season.active && !d.attempt_id && !d.expired && <>
            {!d.accepted_at && season.today > d.scheduled_on && <p>La data proposada ja ha passat.</p>}
            {!d.accepted_at && season.today <= d.scheduled_on && me.id === d.defender_id &&
              <GameForm action="accept_duel" submit="Accepta el duel i la data" params={() => ({ duel: d.id })} />}
            {d.accepted_at && season.today >= d.scheduled_on && <details>
              <summary className="mb-4 cursor-pointer font-bold text-accent">Registra el resultat</summary>
              <ResultForm challenge={challenge} duel={d} />
            </details>}
          </>}
        </article>
      })}
    </section>
  )
}
