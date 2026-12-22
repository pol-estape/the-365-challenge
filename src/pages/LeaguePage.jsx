import LeagueReview, { Evidence } from '../components/LeagueReview.jsx'
import ResultForm from '../components/ResultForm.jsx'
import { LeagueHighlights, LeagueProfile } from '../components/LeagueHighlights.jsx'
import ParticipantsPage from './ParticipantsPage.jsx'
import ActivityList from '../components/ActivityList.jsx'
import RivalriesPage from './RivalriesPage.jsx'
import NotificationsPage from './NotificationsPage.jsx'
import HallOfFamePage from './HallOfFamePage.jsx'
import { leagueStats } from '../utils/league.js'
import { CompetitionContext } from '../hooks/useCompetition.js'
import { useState, useEffect, useMemo } from 'react'
import { Link, Navigate, useLocation, useParams } from 'react-router'
import { Medal, Swords, BookOpen, History, Crown } from 'lucide-react'
import GameForm from '../components/GameForm.jsx'
import PageHeading from '../components/PageHeading.jsx'
import { ParticipantLink } from '../components/Avatar.jsx'
import { useCompetition } from '../hooks/useCompetition.js'

const tiers = { 2: 'Bronze', 3: 'Plata', 4: 'Or' }
const colors = { 2: 'text-amber-800', 3: 'text-slate-500', 4: 'text-gold' }
const date = (value) =>
  new Date(value).toLocaleString('ca', { timeZone: 'Europe/Madrid', dateStyle: 'medium', timeStyle: 'short' })
const open = (game) => ['pending', 'accepted'].includes(game.status)

function Appointment({ game, medal, crown }) {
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

function MedalSlot({ person, value, medal }) {
  const { league, me, role, season, participantById, participants } = useCompetition()
  const planning = !season.active && !season.closed
  const canEdit = planning && (person.id === me.id || role === 'admin')
  const missing = participants.filter((p) => !medal?.votes.includes(p.id))
  const holders = league.awards.filter((a) => a.medal === medal?.id)
  const crown = person.id === me.id || holders.some((a) => a.winner === me.id)
  const rival = crown ? medal?.champion : person.id
  const pending = league.matches.some((g) => open(g) && g.medal === medal?.id && g.challenger === me.id)
  return (
    <article className="game-panel content-start">
      <div className={'flex items-center gap-2 font-bold ' + colors[value]}>
        <Medal size={19} />
        {tiers[value]} · {value} punts
      </div>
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
            <Crown size={17} className="text-gold" /> {participantById[medal.champion].name}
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
    </article>
  )
}

function Collection({ profiles }) {
  const { league, participants, me, challengeById, activity, participantById } = useCompetition()
  const { participantId, challengeId } = useParams()
  const [filter, setFilter] = useState('')
  const [query, setQuery] = useState('')
  const [tier, setTier] = useState('')
  const normalize = (value) =>
    value
      .toLocaleLowerCase('ca')
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
  function visible(person, value, medal) {
    if (challengeId) return medal?.id === challengeId
    const text = [person.name, medal?.title, participantById[medal?.champion]?.name].join(' ')
    return (!tier || Number(tier) === value) && normalize(text).includes(normalize(query.trim()))
  }
  const people = participants.filter((p) => !participantId || p.id === participantId)
  return (
    <>
      <PageHeading
        icon={Medal}
        title={
          challengeById[challengeId]?.title ??
          participantById[participantId]?.name ??
          (profiles ? 'Participants' : 'Medalles')
        }
        description="Cada líder defensa tres activitats, ordenades de menys a més dificultat."
      />
      {!participantId && !challengeId && (
        <div className="flex flex-wrap gap-2">
          <input
            type="search"
            className="field mb-5 p-2"
            value={query}
            aria-label="Cerca un repte"
            placeholder="Repte, líder o campió"
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            className="field mb-5 p-2"
            value={tier}
            aria-label="Tipus de medalla"
            onChange={(e) => setTier(e.target.value)}
          >
            <option value="">Totes les medalles</option>
            {Object.entries(tiers).map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
          <select
            aria-label="Filtra per líder"
            className="field mb-5 p-2"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">Tots els líders</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      )}
      {people
        .filter((p) => !filter || p.id === filter)
        .map((person) => {
          const owned = league.medals.filter((m) => m.leader === person.id)
          if (
            ![2, 3, 4].some((v) =>
              visible(
                person,
                v,
                owned.find((m) => m.value === v),
              ),
            )
          )
            return null
          const awards = league.awards.filter((a) => a.winner === person.id)
          const score = league.ranking.find((r) => r.participant_id === person.id)
          return (
            <section key={person.id} className="mb-7 grid gap-3">
              <div className="flex items-center gap-3">
                <ParticipantLink person={person} />
                {person.id === me.id && 'Tu'}
              </div>
              {profiles && (
                <div className="game-panel">
                  <p>
                    Corones ·{' '}
                    {league.medals
                      .filter((m) => m.champion === person.id)
                      .map((m) => m.title)
                      .join(', ') || 'Cap'}
                  </p>
                  {score.defense_points > 0 && (
                    <p>Corones pròpies al tancament · {score.defense_points} punts</p>
                  )}
                  <p>Medalles obtingudes · {awards.length}</p>
                  {awards.map((a) => (
                    <Link className="text-link" key={a.medal} to={'/reptes/' + a.medal}>
                      {challengeById[a.medal].title} · {date(a.finished)} · {a.value} punts{' '}
                      {a.first_bonus ? '+1 FIRST' : ''} {a.king_bonus ? '+' + a.king_bonus + ' KING' : ''}
                    </Link>
                  ))}
                </div>
              )}
              {challengeId && (
                <section className="panel">
                  <h2 className="p-5 font-bold">Historial del repte</h2>
                  <ActivityList events={activity.filter((e) => e.challengeId === challengeId)} />
                  <Link className="text-link p-5" to={'/validacions?repte=' + challengeId}>
                    Consulta els resultats i les proves
                  </Link>
                </section>
              )}
              {profiles && participantId && <LeagueProfile id={person.id} />}
              {(!profiles || participantId) && (
                <div className={challengeId ? 'grid gap-3' : 'grid gap-3 md:grid-cols-3'}>
                  {[2, 3, 4].map((value) => {
                    const medal = owned.find((m) => m.value === value)
                    return (
                      visible(person, value, medal) && (
                        <MedalSlot key={medal?.id ?? value} person={person} value={value} medal={medal} />
                      )
                    )
                  })}
                </div>
              )}
            </section>
          )
        })}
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
  const [player, setPlayer] = useState('')
  const [type, setType] = useState('')
  const games = league.matches.filter(
    (g) =>
      (history ? !open(g) : open(g)) &&
      (!player || [g.challenger, g.defender].includes(player)) &&
      (!type || g[type]),
  )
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
        icon={history ? History : Swords}
        title={history ? 'Historial' : 'Duels'}
        description={
          history
            ? 'Resultats i canvis de corona.'
            : 'Pacteu dia, hora i lloc. El líder registra el guanyador en acabar el duel.'
        }
      />
      <div className="game-form mb-4 sm:grid-cols-2">
        <label>
          Participant
          <select value={player} onChange={(e) => setPlayer(e.target.value)}>
            <option value="">Tots els participants</option>
            {Object.values(participantById).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        {history ? (
          <label>
            Activitat
            <select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">Tota l’activitat</option>
              <option value="earned">Medalles guanyades</option>
              <option value="transferred">Canvis de corona</option>
              <option value="winner">Duels completats</option>
            </select>
          </label>
        ) : (
          <Link className="text-link" to="/validacions">
            Validacions pendents →
          </Link>
        )}
      </div>
      {!history &&
        Array.from(immunity, ([id, end]) => (
          <p key={id} className="game-panel mb-4">
            {challengeById[id].title} · Tens immunitat fins al {date(end)}.
          </p>
        ))}
      <div className="grid gap-4 md:grid-cols-2">
        {!games.length && (
          <p className="game-panel">{history ? 'Encara no hi ha resultats.' : 'No hi ha duels pendents.'}</p>
        )}
        {games.map((g) => {
          const m = challengeById[g.medal]
          const players = [g.challenger, g.defender]
          const pending = g.status === 'pending'
          const due = Date.parse(g.scheduled) <= now
          return (
            <article key={g.id} className="game-panel content-start">
              <Link to={'/reptes/' + m.id} className="text-link">
                {m.title} · {g.crown ? 'Corona' : 'Medalla'}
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
      open(g) &&
      [g.challenger, g.defender, league.medals.find((m) => m.id === g.medal)?.leader].includes(me.id),
  )
  const approved = league.medals.filter((m) => participants.every((p) => m.votes.includes(p.id))).length
  return (
    <>
      <header className="league-banner mb-5">
        <div>
          <p className="font-bold uppercase tracking-widest text-amber-200">★ Embrace the Communism ★</p>
          <h1 className="my-3 text-3xl font-black uppercase sm:text-5xl">Classificació · {season.year}</h1>
          <p>
            {season.closed
              ? 'Puntuació definitiva amb el bonus KING.'
              : 'El bonus KING se sumarà quan es tanqui la lliga.'}
          </p>
          <Link
            className="mt-4 inline-block rounded-lg bg-honey px-4 py-2 font-bold text-amber-950"
            to="/reptes"
          >
            Explora les medalles →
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
        <Link className="game-panel hover:border-accent" to="/duels">
          <strong>Els teus duels pendents · {pending.length}</strong>Consulta les cites i els arbitratges
        </Link>
      </div>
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

function Rules() {
  return (
    <>
      <PageHeading
        icon={BookOpen}
        title="Reglament"
        description="Communist Medal League · Embrace the Communism"
      />
      <div className="grid gap-4 leading-relaxed">
        <section className="game-panel">
          <h2>Una lliga anual</h2>
          <p>
            De l’1 de gener a les 00.00 al 31 de desembre a les 23.59, hora peninsular. Guanya qui suma més
            punts. En cas d’empat guanya qui té més medalles i, si persisteix, qui va aconseguir abans la seva
            última medalla.
          </p>
          <p>
            El bronze val 2 punts, la plata 3 i l’or 4. Cada medalla es pot obtenir una sola vegada per
            persona i es conserva tot l’any. El primer rival que la guanya suma 1 punt extra (FIRST).
          </p>
          <p>
            Al tancament, el campió de cada activitat suma una altra vegada el valor base (KING). Amb la
            corona, el bronze val 4 punts, la plata 6 i l’or 8, també per al líder. Sense la corona, el líder
            no suma cap punt per la seva activitat. FIRST se suma a part. Les corones anteriors no puntuen.
          </p>
        </section>
        <section className="game-panel">
          <h2>Les tres activitats</h2>
          <p>
            Abans de començar, tot el grup ha d’aprovar les activitats de cada líder i les normes escrites. El
            bronze és la més fàcil per al rival i l’or la més difícil. Només s’admeten excepcions per acord
            del grup i els canvis de normes han de ser excepcionals.
          </p>
          <p>
            Cal començar de zero en igualtat de condicions, sense avantatges per recursos acumulats. Tothom ha
            de poder practicar a casa a baix cost, amb els mínims acordats, i dominar la prova en dos mesos.
            El duel és individual, amb victòria objectiva i sense ajuda externa fora de la prevista a les
            normes.
          </p>
        </section>
        <section className="game-panel">
          <h2>Desafiaments i immunitat</h2>
          <p>
            Desafia el líder per la medalla. El defensor ha d’acceptar i pactar dia, hora i lloc tan aviat com
            sigui possible. El grup decidirà les conseqüències de qualsevol retard intencionat.
          </p>
          <p>
            En acabar, el líder registra el guanyador amb una prova o un testimoni neutral. Un tercer
            participant ha de validar el resultat abans del tancament perquè compti. Si es rebutja, el líder
            pot corregir-lo i un administrador neutral pot resoldre el desacord. Des del registre del
            resultat, el defensor pot rebutjar nous reptes de la mateixa activitat durant 48 hores, tant si
            guanya com si perd.
          </p>
        </section>
        <section className="game-panel">
          <h2>Una corona per activitat</h2>
          <p>
            El líder comença amb la corona. Si encara la té quan el vences, guanyes medalla i corona alhora.
            Si ja l’ha perduda, només guanyes la medalla.
          </p>
          <p>
            Amb la medalla pots desafiar el campió. El líder sempre pot reclamar la corona. S’apliquen les
            mateixes obligacions i immunitat. El líder fa de jutge quan no hi participa. La corona passa a qui
            venç el campió i perdre-la no treu cap medalla.
          </p>
        </section>
      </div>
    </>
  )
}

export default function LeaguePage() {
  const competition = useCompetition()
  const { league, participants, season } = competition
  const stats = useMemo(() => leagueStats(league, participants, season), [league, participants, season])
  return (
    <CompetitionContext.Provider value={{ ...competition, ...stats }}>
      <LeagueRoute />
    </CompetitionContext.Provider>
  )
}

function LeagueRoute() {
  const { pathname } = useLocation()
  const { participantId, challengeId } = useParams()
  const { participantById, challengeById, role } = useCompetition()
  if (pathname === '/') return <Standings />
  if (pathname === '/reglament') return <Rules />
  if (pathname === '/rivalitats') return <RivalriesPage />
  if (pathname === '/palmares') return <HallOfFamePage />
  if (pathname === '/notificacions') return <NotificationsPage />
  if (pathname === '/validacions') return <LeagueReview key="review" />
  if (pathname === '/administracio' && role === 'admin') return <LeagueReview key="admin" admin />
  if (pathname === '/duels' || pathname === '/historial')
    return <Matches key={pathname} history={pathname === '/historial'} />
  if (pathname === '/reptes' || Object.hasOwn(challengeById, challengeId))
    return <Collection key={pathname} />
  if (pathname === '/participants') return <ParticipantsPage />
  if (Object.hasOwn(participantById, participantId)) return <Collection key={pathname} profiles />
  return <Navigate to="/" replace />
}
