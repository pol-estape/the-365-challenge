import { getSupabase } from './supabase.js'

// Consultes per a la futura sessió autenticada. RLS delimita les edicions visibles.
async function read(query) {
  const { data } = await query.throwOnError()
  return data
}

function forSeason(table, year, columns = '*') {
  return getSupabase().from(table).select(columns).eq('season_year', year)
}

export function listSeasons() {
  return read(getSupabase().from('seasons').select('*').order('year', { ascending: false }))
}

export function listParticipants(year) {
  return read(forSeason('season_participants', year, 'participant:participants(*)').order('participant_id'))
}

export function listChallenges(year) {
  return read(forSeason('current_challenges', year).order('title'))
}

export function listCategories() {
  return read(getSupabase().from('categories').select('*').order('name'))
}

export function listAttempts(year, challengeId) {
  return read(forSeason('attempts', year, '*, validations(*)')
    .eq('challenge_id', challengeId)
    .order('occurred_at', { ascending: false })
    .order('id', { ascending: false }))
}

export function listActivity(year, { conquestsOnly = false } = {}) {
  const query = forSeason('challenge_activity', year)
    .order('occurred_at', { ascending: false })
    .order('id', { ascending: false })
  if (conquestsOnly) query.eq('is_conquest', true)
  return read(query)
}

export function listScores(year) {
  return read(forSeason('season_scores', year)
    .order('points', { ascending: false })
    .order('crowns', { ascending: false })
    .order('conquests', { ascending: false }))
}
