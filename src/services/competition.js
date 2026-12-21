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

export function listAttempts(year, challengeId, signal) {
  return read(forSeason('attempts', year, '*, validations(*)')
    .eq('challenge_id', challengeId)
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
  const [members, challenges, allCategories, events, scores] = await Promise.all([
    listParticipants(year, signal),
    listChallenges(year, signal),
    listCategories(signal),
    listActivity(year, { signal }),
    listScores(year, signal),
  ])

  const participants = members.map(({ participant }) => participant)
  const participantById = indexById(participants)
  const categories = allCategories.filter(({ id }) => challenges.some((row) => row.category_id === id))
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
      activity.some((e) => !challengeById[e.challengeId] || !participantById[e.participantId] || !participantById[e.previousChampionId])) {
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
    },
    me: participantById[edition.participant_id],
    role: edition.role,
    participants, participantById, currentChallenges, challengeById, categories, categoryById, activity,
    conquestHistory: activity.filter((event) => event.isConquest),
    leaderboard: rankParticipants(participants, scores),
  }
}
