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

export function listSeasons(signal) {
  return read(select('my_competitions').order('year', { ascending: false }), signal)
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
  const query = forSeason('challenge_activity', year)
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

export async function loadCompetition(selectedYear, signal) {
  const seasons = await listSeasons(signal)
  if (!seasons.length) return null

  const edition = seasons.find(({ year }) => year === selectedYear) ?? seasons[0]
  const { year } = edition
  const [members, challenges, categories, events, scores, attempts, proposals, duels, bests] = await Promise.all([
    listParticipants(year, signal),
    listChallenges(year, signal),
    listCategories(signal),
    listActivity(year, { signal }),
    listScores(year, signal),
    listAttempts(year, signal),
    read(forSeason('proposals', year).order('id'), signal),
    read(forSeason('duel_schedule', year).order('requested_at').order('id'), signal),
    read(forSeason('personal_bests', year).order('challenge_id').order('place').order('participant_id'), signal),
  ])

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
  const activity = events.map((row) => ({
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
      activity.some((e) => !challengeById[e.challengeId] || !participantById[e.participantId] || !participantById[e.previousChampionId]) ||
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
