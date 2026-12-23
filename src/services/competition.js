import { leagueStats } from '../utils/league.js'
import { rankParticipants } from '../utils/competition.js'
import { getSupabase } from './supabase.js'

// Continua si el límit de files de l’API ha retallat la resposta.
async function read(query, signal) {
  const rows = []
  let total
  do {
    const { data, count } = await query.range(rows.length, rows.length + 499)
      .abortSignal(signal).throwOnError()
    rows.push(...data)
    total = count
    if (!data.length && rows.length < total) throw new Error('Resposta incompleta de Supabase.')
  } while (rows.length < total)
  return rows
}

function select(table, columns = '*') {
  return getSupabase().from(table).select(columns, { count: 'exact' })
}

function forSeason(table, year, columns) {
  return select(table, columns).eq('season_year', year)
}

export const firstLeagueYear = 2027

export function visibleSeasons(editions) {
  const leagues = editions.filter((s) => s.medal_league && s.year >= firstLeagueYear)
  // Abans de la migració només podem consultar el grup, mai els resultats antics.
  if (editions.length && editions.every((s) => !Object.hasOwn(s, 'medal_league'))) {
    const { year, participant_id } = editions[0]
    return [{ year: firstLeagueYear, participant_id, rosterYear: year, pendingActivation: true }]
  }
  return leagues
}

export async function listSeasons(signal) {
  const editions = await read(select('my_competitions').order('year', { ascending: false }), signal)
  return visibleSeasons(editions)
}

export function listParticipants(year, signal) {
  return read(forSeason('season_participants', year, 'participant:participants(*)').order('participant_id'), signal)
}

export function listChallenges(year, signal) {
  return read(forSeason('current_challenges', year).order('title').order('id'), signal)
}

export function listCategories(signal) {
  return read(select('categories').order('name'), signal)
}

export function listAttempts(year, signal) {
  return read(forSeason('attempts', year, '*, validations(*), witnesses(participant_id), reviews(*), proofs(*)')
    .order('occurred_at', { ascending: false })
    .order('id', { ascending: false }), signal)
}

export function listActivity(year, { conquestsOnly = false, signal } = {}) {
  const query = forSeason('season_activity', year)
    .order('occurred_at', { ascending: false })
    .order('id', { ascending: false })
  if (conquestsOnly) query.eq('is_conquest', true)
  return read(query, signal)
}

export function listScores(year, signal) {
  return read(forSeason('season_scores', year).order('participant_id'), signal)
}

function indexById(rows) {
  return Object.fromEntries(rows.map((item) => [item.id, item]))
}

const official = ['challenges', 'events', 'scores', 'bests', 'insights', 'history']
const affected = {
  proposals: ['proposals'],
  challenges: official,
  attempts: ['attempts'],
  reviews: ['attempts', 'insights'],
  notifications: ['notifications', 'insights'],
  validations: ['attempts', ...official],
  duels: ['duels'],
}

const queries = {
  notifications: (year, signal) => read(forSeason('notifications', year)
    .order('created_at', { ascending: false }).order('id'), signal),
  insights: (y, signal) => read(getSupabase().rpc('season_insights', { y }, { count: 'exact' }).order('participant_id'), signal),
  history: (y, signal) => read(getSupabase().rpc('score_history', { y }, { count: 'exact' }).order('participant_id'), signal),
  members: listParticipants,
  challenges: listChallenges,
  categories: (_, signal) => listCategories(signal),
  events: (year, signal) => listActivity(year, { signal }),
  scores: listScores,
  attempts: listAttempts,
  proposals: (year, signal) => read(forSeason('proposals', year).order('id'), signal),
  duels: (year, signal) => read(forSeason('duel_schedule', year).order('requested_at').order('id'), signal),
  bests: (year, signal) => read(forSeason('personal_bests', year).order('challenge_id').order('place').order('participant_id'), signal),
}

export async function loadArchive(year, signal, medalLeague = false) {
  if (medalLeague) {
    const [members, { data }] = await Promise.all([
      listParticipants(year, signal),
      getSupabase().rpc('league_state', { y: year }).abortSignal(signal).throwOnError(),
    ])
    const stats = leagueStats(data, members.map(m => m.participant), { year, closed: true })
    return { ...stats, challenges: data.medals, events: stats.activity, league: data }
  }
  const [members, scores, challenges, events, insights] = await Promise.all(
    ['members', 'scores', 'challenges', 'events', 'insights'].map((key) => queries[key](year, signal)),
  )
  const leaderboard = rankParticipants(members.map(({ participant }) => participant), scores)
  return { leaderboard, challenges, events, insights }
}

function listRevisions(year, signal) {
  return read(forSeason('competition_changes', year, 'source,revision').order('source'), signal)
}

const api = {
  listSeasons, listRevisions, queries,
  leagueState: (y, signal) => getSupabase().rpc('league_state', { y }).abortSignal(signal).throwOnError(),
}

export async function loadCompetition(selectedYear, signal, previous, force = false, source = api) {
  const [seasons, changes] = await Promise.all([
    source.listSeasons(signal),
    previous && source.listRevisions(selectedYear, signal),
  ])
  const edition = seasons.find(({ year }) => year === selectedYear) ?? (previous ? null : seasons[0])
  if (!edition) return null

  // Llegim les revisions abans de les vistes. Un avís durant la càrrega
  // quedarà pendent i mai donarà per llegit un canvi posterior.
  const { year } = edition
  if (edition.pendingActivation) {
    const members = await source.queries.members(edition.rosterYear, signal)
    const participants = members.map(({ participant }) => participant)
    const participantById = indexById(participants)
    const me = participantById[edition.participant_id]
    if (!me) return null
    return { competition: {
      season: { year, pendingActivation: true }, seasons: [{ year }],
      participants, participantById, me, challengeById: {}, notifications: [],
    } }
  }
  const revisions = new Map((changes || await source.listRevisions(year, signal)).map((r) => [r.source, r.revision]))
  const changed = [...revisions.keys()].filter((key) => previous?.revisions.get(key) !== revisions.get(key))
  const full = force || !previous || changed.includes('season_participants') ||
    previous.competition.role !== edition.role || previous.competition.me.id !== edition.participant_id ||
    previous.competition.season.today !== edition.today
  if (!full && !changed.length && JSON.stringify(seasons) === JSON.stringify(previous.competition.seasons)) return previous
  if (edition.medal_league) {
    const [members, { data }, notifications] = await Promise.all([
      source.queries.members(year, signal),
      source.leagueState(year, signal),
      source.queries.notifications(year, signal),
    ])
    const participants = members.map(({ participant }) => participant)
    const participantById = indexById(participants)
    if (!data || !participantById[edition.participant_id]) throw new Error('Edició no disponible.')
    return { revisions, competition: {
      league: data, seasons, participants, participantById, role: edition.role,
      me: participantById[edition.participant_id], challengeById: indexById(data.medals),
      notifications,
      season: {
        year, startsOn: edition.starts_on, endsOn: edition.ends_on, today: edition.today,
        closed: edition.today > edition.ends_on,
        active: edition.today >= edition.starts_on && edition.today <= edition.ends_on,
      },
    } }
  }
  const keys = full ? Object.keys(source.queries) : new Set(changed.flatMap((key) => affected[key] ?? []))
  const rows = { ...previous?.rows }
  await Promise.all(Array.from(keys, async (key) => {
    rows[key] = await source.queries[key](year, signal)
  }))
  return { rows, revisions, competition: buildCompetition(seasons, edition, rows) }
}

function buildCompetition(seasons, edition, rows) {
  const { year } = edition
  const { members, challenges, categories, events, scores, attempts, proposals, duels, bests } = rows

  const participants = members.map(({ participant }) => participant)
  const participantById = indexById(participants)
  const categoryById = indexById(categories)
  const currentChallenges = challenges.map((row) => ({
    ...row,
    ownerId: row.owner_id,
    categoryId: row.category_id,
    championId: row.champion_id,
    higherIsBetter: row.higher_is_better,
    initialRecord: row.initial_record,
  }))
  const challengeById = indexById(currentChallenges)
  const activity = [...new Map(events.map((row) => [row.id, row])).values()].map((row) => ({
    ...row,
    date: row.occurred_at,
    participantId: row.participant_id,
    challengeId: row.challenge_id,
    previousChampionId: row.previous_champion_id,
    previousRecord: row.previous_record,
    isConquest: row.is_conquest,
  }))

  // No publiquem una instantània parcial si canvien els permisos durant la càrrega.
  if (participants.length !== scores.length || !Object.hasOwn(participantById, edition.participant_id) ||
      currentChallenges.some((c) => !participantById[c.ownerId] || !participantById[c.championId] || !categoryById[c.categoryId]) ||
      scores.some((s) => !participantById[s.participant_id] || !s.position) ||
      activity.some((e) => !challengeById[e.challengeId] || !participantById[e.participantId] ||
        (e.crown_changed && !participantById[e.previousChampionId]) || (e.rival_id && !participantById[e.rival_id])) ||
      proposals.some((p) => !participantById[p.owner_id] || !categoryById[p.category_id]) ||
      [...attempts, ...duels, ...bests].some((row) => !challengeById[row.challenge_id])) {
    throw new Error('Dades incompletes de la competició.')
  }

  return {
    seasons,
    season: {
      year,
      startsOn: edition.starts_on,
      endsOn: edition.ends_on,
      crownPoints: edition.crown_points,
      conquestPoints: edition.conquest_points,
      today: edition.today,
      closed: edition.today > edition.ends_on,
      active: edition.today >= edition.starts_on && edition.today <= edition.ends_on,
    },
    me: participantById[edition.participant_id],
    role: edition.role,
    proposals, duels, bests,
    notifications: rows.notifications,
    insights: rows.insights,
    history: rows.history,
    results: attempts.map((attempt) => {
      const decision = Array.isArray(attempt.validations) ? attempt.validations[0] : attempt.validations
      return {
        ...attempt, decision,
        state: decision?.disputed ? 'disputed' : decision?.decision ?? 'pending',
        witnessIds: attempt.witnesses.map((row) => row.participant_id),
      }
    }),
    participants, participantById, currentChallenges, challengeById, categories, categoryById, activity,
    conquestHistory: activity.filter((event) => event.isConquest),
    leaderboard: rankParticipants(participants, scores),
  }
}
