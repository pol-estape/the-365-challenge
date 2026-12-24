import { useState } from 'react'
import { tierLabels } from '../data/medals.js'
import { Link, useSearchParams } from 'react-router'
import { ShieldCheck } from 'lucide-react'
import { useCompetition } from '../hooks/useCompetition.js'
import { Proof } from './ResultReview.jsx'
import GameForm from './GameForm.jsx'
import PageHeading from './PageHeading.jsx'
import { StorageUsage } from '../pages/AdminPage.jsx'

export function Evidence({ game }) {
  const { participantById } = useCompetition()
  const { report, review } = game
  if (!report) return null
  return (
    <div className="grid gap-3 border-t border-line pt-3">
      <strong>Guanyador declarat · {participantById[report.victor].name}</strong>
      {report.comments && <p>{report.comments}</p>}
      {report.witnesses.length > 0 && (
        <p>Testimonis · {report.witnesses.map((id) => participantById[id].name).join(', ')}</p>
      )}
      {report.proofs.map((p, i) => (
        <Proof key={p.path || i} proof={{ ...p, position: i + 1 }} />
      ))}
      {review ? (
        <p>
          {review.decision === 'approved' ? 'Validat' : 'Rebutjat'} per {participantById[review.by].name} ·{' '}
          {review.reason}
        </p>
      ) : (
        <p>Pendent de validació</p>
      )}
    </div>
  )
}

export default function LeagueReview({ admin = false }) {
  const { league, challengeById, participantById, me, season } = useCompetition()
  const [params] = useSearchParams()
  const target = params.get('repte')
  const [filter, setFilter] = useState(admin ? 'rejected' : target ? 'all' : 'pending')
  const games = league.matches.filter(
    (g) =>
      g.report &&
      (!target || target === g.medal) &&
      (filter === 'all' || (g.review?.decision ?? 'pending') === filter),
  )
  return (
    <>
      <PageHeading
        icon={ShieldCheck}
        title={admin ? 'Administració' : 'Validacions'}
        description="Revisa les proves o confirma el duel com a testimoni. Cap dels dos rivals pot validar el resultat."
      />
      {admin && (
        <>
          <Link to="/administracio/seguretat" className="game-panel mb-5 hover:border-accent">
            <strong className="text-base text-accent">Seguretat · Historial d’accessos →</strong>
            Consulta els inicis de sessió, els intents fallits i les peticions de recuperació.
          </Link>
          <StorageUsage />
          <Link to="/reptes" className="text-link mb-5">
            Gestiona les activitats i les aprovacions
          </Link>
        </>
      )}
      <select
        className="field mb-4 p-2"
        aria-label="Estat del resultat"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      >
        <option value="pending">Pendents</option>
        <option value="approved">Validats</option>
        <option value="rejected">Rebutjats</option>
        <option value="all">Tots els resultats</option>
      </select>
      <div className="grid gap-4 md:grid-cols-2">
        {!games.length && <p className="game-panel">No hi ha resultats amb aquest estat.</p>}
        {games.map((g) => {
          const { report, review } = g
          const neutral = ![g.challenger, g.defender].includes(me.id)
          const canVote = admin
            ? review?.decision === 'rejected' && !review.resolved
            : !review && (report.proofs.length > 0 || report.witnesses.includes(me.id))
          return (
            <article className="game-panel content-start" key={report.id}>
              <Link className="text-link" to={'/reptes/' + g.medal}>
                {challengeById[g.medal].title} · {tierLabels[challengeById[g.medal].value]} ·{' '}
                {g.crown ? 'Corona' : 'Medalla'}
              </Link>
              <h2>
                {participantById[g.challenger].name} contra {participantById[g.defender].name}
              </h2>
              <p>
                {new Date(report.at).toLocaleString('ca', { timeZone: 'Europe/Madrid' })} · {g.place}
              </p>
              <Evidence game={g} />
              {season.active && neutral && canVote && (
                <GameForm
                  action="league_review"
                  submit={admin ? 'Resol el desacord' : 'Desa la decisió'}
                  params={(f) => ({
                    game: g.id,
                    submission: report.id,
                    approve: f.get('decision') === 'yes',
                    reason: f.get('reason'),
                  })}
                >
                  <label>
                    Decisió
                    <select required name="decision" defaultValue="">
                      <option value="" disabled>
                        Tria una opció
                      </option>
                      <option value="yes">Aprova</option>
                      <option value="no">Rebutja</option>
                    </select>
                  </label>
                  <label>
                    Motiu {admin ? '(obligatori)' : '(obligatori si rebutges)'}
                    <textarea name="reason" required={admin} />
                  </label>
                </GameForm>
              )}
              {review?.decision === 'rejected' && (
                <Link className="text-link" to="/duels">
                  Revisa el duel
                </Link>
              )}
            </article>
          )
        })}
      </div>
    </>
  )
}
