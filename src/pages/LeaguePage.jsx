import LeagueReview, { Evidence } from '../components/LeagueReview.jsx'
import ResultForm from '../components/ResultForm.jsx'
import { LeagueHighlights, LeagueProfile } from '../components/LeagueHighlights.jsx'
import ChallengesPage from './ChallengesPage.jsx'
import ParticipantsPage from './ParticipantsPage.jsx'
import ActivityList from '../components/ActivityList.jsx'
import RivalriesPage from './RivalriesPage.jsx'
import NotificationsPage from './NotificationsPage.jsx'
import HallOfFamePage from './HallOfFamePage.jsx'
import { leagueStats } from '../utils/league.js'
import { CompetitionContext } from '../hooks/useCompetition.js'
import { lazy, useState, useEffect, useMemo } from 'react'
import { Link, Navigate, useLocation, useParams } from 'react-router'
import { Medal, Swords, History } from 'lucide-react'
import GameForm from '../components/GameForm.jsx'
import HistoryFilters, { ParticipantFilter } from '../components/HistoryFilters.jsx'
import { matchesHistoryFilters } from '../utils/history.js'
import PageHeading from '../components/PageHeading.jsx'
import { ParticipantLink } from '../components/Avatar.jsx'
import { useCompetition } from '../hooks/useCompetition.js'
import MedalBoard, { Appointment, openMatch } from '../components/MedalBoard.jsx'
import { tierLabels } from '../data/medals.js'
import RulesPage from './RulesPage.jsx'

const SecurityPage = lazy(() => import('./SecurityPage.jsx'))

const date = (value) =>
  new Date(value).toLocaleString('ca', { timeZone: 'Europe/Madrid', dateStyle: 'medium', timeStyle: 'short' })

function Collection() {
  const { league, challengeById, activity, participantById } = useCompetition()
  const { participantId, challengeId } = useParams()
  const person = participantById[participantId]
  const challenge = challengeById[challengeId]
  const awards = league.awards.filter((a) => a.winner === participantId)
  const score = league.ranking.find((r) => r.participant_id === participantId)
  return (
    <>
      <PageHeading
        compact
        icon={Medal}
        title={challenge?.title ?? person?.name ?? 'Reptes'}
        description={
          challenge
            ? tierLabels[challenge.value] + ' · Líder i jutge · ' + participantById[challenge.leader].name
            : person
              ? 'Consulta la col·lecció i els reptes de cada medalla.'
              : 'Venç el líder per guanyar la medalla i el campió per aconseguir la corona.'
        }
      />
      {person && (
        <>
          <section className="game-panel mb-5">
            <h2>Col·lecció de {person.name}</h2>
            <p>
              Corones ·{' '}
              {league.medals
                .filter((m) => m.champion === participantId)
                .map((m) => m.title)
                .join(', ') || 'Cap'}
            </p>
            {score.defense_points > 0 && <p>Corones pròpies al tancament · {score.defense_points} punts</p>}
            <p>Medalles obtingudes · {awards.length}</p>
            {awards.map((a) => (
              <Link className="text-link" key={a.medal} to={'/reptes/' + a.medal}>
                {tierLabels[a.value]} · {challengeById[a.medal].title} · {date(a.finished)} · {a.value} punts{' '}
                {a.first_bonus ? '+1 FIRST' : ''} {a.king_bonus ? '+' + a.king_bonus + ' KING' : ''}
              </Link>
            ))}
          </section>
          <h2 className="mb-3 text-xl font-bold">Reptes que defensa</h2>
        </>
      )}
      {challenge && (
        <Link className="text-link mb-4" to="/reptes">
          ← Tots els reptes
        </Link>
      )}
      <MedalBoard leaderId={participantId} challengeId={challengeId} />
      {person && <LeagueProfile id={participantId} />}
      {challenge && (
        <section className="panel">
          <h2 className="p-5 font-bold">Historial del repte</h2>
          <ActivityList events={activity.filter((e) => e.challengeId === challengeId)} />
          <Link className="text-link p-5" to={'/validacions?repte=' + challengeId}>
            Consulta els resultats i les proves
          </Link>
        </section>
      )}
    </>
  )
}

function Matches({ history }) {
  const { league, me, season, participantById, challengeById } = useCompetition()
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 10000)
    return () => clearInterval(timer)
  }, [])
  const name = (id) => participantById[id].name
  const [filters, setFilters] = useState({})
  const games = league.matches.filter((game) => {
    if (history === openMatch(game)) return false
    return matchesHistoryFilters(filters, {
      player: game.challenger,
      rival: game.defender,
      medal: game.earned,
      crown: game.transferred,
      date: game.finished ?? game.scheduled,
    })
  })
  const immunity = new Map()
  for (const g of league.matches) {
    if (g.defender === me.id && g.report && g.review?.decision !== 'rejected' && !immunity.has(g.medal)) {
      const end = Date.parse(g.report.at) + 48 * 3600000
      if (end > now) immunity.set(g.medal, end)
    }
  }
  return (
    <>
      <PageHeading
        compact
        icon={history ? History : Swords}
        title={history ? 'Historial' : 'Duels'}
        description={
          history
            ? 'Resultats i canvis de corona.'
            : 'Pacteu dia, hora i lloc. El líder registra el guanyador en acabar el duel.'
        }
      />
      {history ? (
        <HistoryFilters filters={filters} onChange={setFilters} count={games.length} />
      ) : (
        <div className="game-form mb-4 sm:grid-cols-2">
          <ParticipantFilter
            value={filters.participant ?? ''}
            onChange={(participant) => setFilters({ participant })}
          />
          <Link className="text-link" to="/validacions">
            Validacions pendents →
          </Link>
        </div>
      )}
      {!history &&
        Array.from(immunity, ([id, end]) => (
          <p key={id} className="game-panel mb-4">
            {challengeById[id].title} · Tens immunitat fins al {date(end)}.
          </p>
        ))}
      <div className="grid gap-4 md:grid-cols-2">
        {!games.length && (
          <p className="game-panel">
            {history && (filters.type || filters.month || filters.participant)
              ? 'Cap activitat coincideix amb els filtres.'
              : history
                ? 'Encara no hi ha resultats.'
                : 'No hi ha duels pendents.'}
          </p>
        )}
        {games.map((g) => {
          const m = challengeById[g.medal]
          const players = [g.challenger, g.defender]
          const pending = g.status === 'pending'
          const due = Date.parse(g.scheduled) <= now
          return (
            <article key={g.id} className="game-panel content-start">
              <Link to={'/reptes/' + m.id} className="text-link">
                {m.title} · {tierLabels[m.value]} · {g.crown ? 'Corona' : 'Medalla'}
              </Link>
              <h2>
                {name(g.challenger)} contra {name(g.defender)}
              </h2>
              <p>
                {date(g.scheduled)} · {g.place}
              </p>
              <p>Jutge · {name(m.leader)}</p>
              {history && g.report && <Evidence game={g} />}
              {history ? (
                g.winner ? (
                  <p className="font-bold">
                    {date(g.finished)} · Guanya {name(g.winner)}
                    {g.earned ? ' · Medalla' : ''}
                    {g.transferred ? ' · Nova corona' : ''}
                  </p>
                ) : (
                  <p>
                    {g.status === 'expired' ? 'Anul·lat per canvi de campió' : 'Rebutjat durant la immunitat'}
                  </p>
                )
              ) : (
                <>
                  <p>
                    {pending
                      ? 'Proposta de ' + name(g.proposed_by) + (due ? ' · Cal una nova data' : '')
                      : 'Cita confirmada'}
                  </p>
                  {season.active && pending && players.includes(me.id) && (
                    <>
                      {g.proposed_by !== me.id && !due && (
                        <GameForm
                          action="league_match"
                          submit="Accepta la cita"
                          params={() => ({ operation: 'accept', game: g.id })}
                        />
                      )}
                      <details>
                        <summary className="text-link cursor-pointer">Proposa un altre horari o lloc</summary>
                        <Appointment game={g} />
                      </details>
                      {g.defender === me.id && immunity.has(g.medal) && (
                        <GameForm
                          action="league_match"
                          submit="Rebutja per immunitat"
                          params={() => ({ operation: 'decline', game: g.id })}
                        />
                      )}
                    </>
                  )}
                  {g.report && <Evidence game={g} />}
                  {g.report && !g.review && (
                    <Link className="text-link" to="/validacions">
                      Revisa la validació
                    </Link>
                  )}
                  {season.active &&
                    !pending &&
                    due &&
                    me.id === m.leader &&
                    (!g.report || g.review?.decision === 'rejected') && (
                      <ResultForm
                        challenge={m}
                        duel={{ id: g.id, challenger_id: g.challenger, defender_id: g.defender }}
                      />
                    )}
                </>
              )}
            </article>
          )
        })}
      </div>
    </>
  )
}

function Standings() {
  const { league, leaderboard, participantById, participants, season, me } = useCompetition()
  const pending = league.matches.filter(
    (g) =>
      openMatch(g) &&
      [g.challenger, g.defender, league.medals.find((m) => m.id === g.medal)?.leader].includes(me.id),
  )
  const planning = !season.active && !season.closed
  const mine = league.medals.filter((m) => m.leader === me.id).length
  const votes = league.medals.filter((m) => !m.votes.includes(me.id)).length
  const approved = league.medals.filter((m) => participants.every((p) => m.votes.includes(p.id))).length
  return (
    <>
      <header className="league-banner mb-5">
        <div>
          <p className="font-bold uppercase tracking-widest text-amber-200">★ Embrace the Communism ★</p>
          <h1 className="my-3 text-3xl font-black uppercase sm:text-5xl">{planning ? 'Prepara la lliga' : 'Classificació'} · {season.year}</h1>
          <p>
            {planning
              ? 'Proposa un repte de bronze, un de plata i un d’or. El grup ha d’aprovar les normes de cada activitat per unanimitat.'
              : season.closed
              ? 'Puntuació definitiva amb el bonus KING.'
              : 'El bonus KING se sumarà quan es tanqui la lliga.'}
          </p>
          <Link
            className="mt-4 inline-block rounded-lg bg-honey px-4 py-2 font-bold text-amber-950"
            to={planning ? `/participants/${me.id}` : '/reptes'}
          >
            {planning ? `Els meus reptes · ${mine} de 3 →` : 'Explora els reptes →'}
          </Link>
        </div>
      </header>
      <div className="mb-5 grid gap-3 sm:grid-cols-2">
        <Link className="game-panel hover:border-accent" to="/reptes">
          <strong>
            Activitats aprovades · {approved} de {participants.length * 3}
          </strong>
          Consulta les medalles i les normes
        </Link>
        {planning ? (
          <Link className="game-panel hover:border-accent" to="/reptes?pendent=1">
            <strong>Et falta votar · {votes}</strong>
            {votes ? 'Revisa les propostes pendents' : 'Has votat totes les propostes disponibles'}
          </Link>
        ) : (
          <Link className="game-panel hover:border-accent" to="/duels">
            <strong>Els teus duels pendents · {pending.length}</strong>Consulta les cites i els arbitratges
          </Link>
        )}
      </div>
      {planning && <h2 className="mb-3 text-xl font-bold">Classificació inicial</h2>}
      <div className="game-panel overflow-x-auto">
        <table className="w-full text-right text-sm">
          <thead>
            <tr className="text-muted">
              <th scope="col">#</th>
              <th scope="col" className="p-3 text-left">
                Participant
              </th>
              <th scope="col">Medalles</th>
              <th scope="col" className="hidden sm:table-cell">
                Corones
              </th>
              <th scope="col" className="pl-2">
                Punts
              </th>
            </tr>
          </thead>
          <tbody>
            {leaderboard.map((r) => (
              <tr key={r.participant_id} className="border-t border-line">
                <td>{r.position}</td>
                <td className="p-3 text-left">
                  <ParticipantLink person={participantById[r.participant_id]} />
                </td>
                <td>{r.medals}</td>
                <td className="hidden sm:table-cell">{r.crowns}</td>
                <td className="text-lg font-bold text-gold">{r.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <LeagueHighlights />
    </>
  )
}

export default function LeaguePage() {
  const competition = useCompetition()
  const { league, participants, season } = competition
  const { pathname } = useLocation()
  const stats = useMemo(() => league && leagueStats(league, participants, season), [league, participants, season])
  if (season.pendingActivation) return pathname === '/reglament' ? <RulesPage /> : <ChallengesPage />
  return (
    <CompetitionContext.Provider value={{ ...competition, ...stats }}>
      <LeagueRoute />
    </CompetitionContext.Provider>
  )
}

function LeagueRoute() {
  const { pathname } = useLocation()
  const { participantId, challengeId } = useParams()
  const { participantById, challengeById, role, season, me } = useCompetition()
  if (pathname === '/') return <Standings />
  if (pathname === '/reglament') return <RulesPage />
  if (pathname === '/rivalitats') return <RivalriesPage />
  if (pathname === '/palmares') return <HallOfFamePage />
  if (pathname === '/notificacions') return <NotificationsPage />
  if (pathname === '/validacions') return <LeagueReview key="review" />
  if (pathname === '/administracio/seguretat' && role === 'admin')
    return <SecurityPage key={season.year + '-' + me.id} />
  if (pathname === '/administracio' && role === 'admin') return <LeagueReview key="admin" admin />
  if (pathname === '/duels' || pathname === '/historial')
    return <Matches key={pathname} history={pathname === '/historial'} />
  if (pathname === '/reptes' || Object.hasOwn(challengeById, challengeId))
    return <Collection key={pathname} />
  if (pathname === '/participants') return <ParticipantsPage />
  if (Object.hasOwn(participantById, participantId)) return <Collection key={pathname} />
  return <Navigate to="/" replace />
}
