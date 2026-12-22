// Les dues dates són dies civils de Madrid retornats per my_competitions.
export function daysLeft({ today, endsOn }) {
  return Math.max(0, 1 + (Date.parse(endsOn) - Date.parse(today)) / 86400000)
}

function duelStats(events, id) {
  const games = events.filter((e) => e.duel_result && (e.participantId === id || e.rival_id === id))
  const draws = games.filter((e) => e.duel_result === 'draw').length
  const won = games.filter((e) => e.participantId === id && e.duel_result !== 'draw').length
  return {
    games: games.length, won, draws, lost: games.length - draws - won,
    rate: games.length ? Math.round(100 * won / games.length) : null,
  }
}

export function personalStats({ results, activity, bests, insights, history }, id) {
  const stats = insights.find((row) => row.participant_id === id)
  return {
    ...stats, ...duelStats(activity, id),
    history: history.find((row) => row.participant_id === id)?.history ?? [],
    registered: results.filter((r) => r.participant_id === id || r.defender_id === id).length,
    validated: activity.filter((e) => e.participantId === id || e.rival_id === id).length,
    gained: activity.filter((e) => e.crown_changed && e.participantId === id).length,
    dropped: activity.filter((e) => e.crown_changed && e.previousChampionId === id).length,
    bests: bests.filter((b) => b.participant_id === id),
  }
}

// El rival real pot ser diferent del líder. Una defensa també és una victòria.
// Conservem cada duel, encara que es repeteixin l’activitat i els contrincants.
export function duelVictoryMap(events, kind = 'all') {
  const wins = new Map()
  for (const event of events) {
    const { participantId: winner, rival_id: opponent, duel_result: result } = event
    if (!winner || !opponent || winner === opponent || !['challenger', 'defender'].includes(result)) continue
    if (kind !== 'all' && event.duelKind !== kind) continue
    if (!wins.has(winner)) wins.set(winner, new Map())
    const row = wins.get(winner)
    if (!row.has(opponent)) row.set(opponent, [])
    row.get(opponent).push(event)
  }
  return (winner, opponent) => wins.get(winner)?.get(opponent) ?? []
}

// Les medalles, a diferència de les victòries, són úniques per activitat.
export function conquestMap(events) {
  const map = new Map()
  for (const e of events) {
    if (!e.isConquest) continue
    if (!map.has(e.participantId)) map.set(e.participantId, new Map())
    const row = map.get(e.participantId)
    if (!row.has(e.owner_id)) row.set(e.owner_id, new Set())
    row.get(e.owner_id).add(e.challengeId)
  }
  return (player, owner) => [...(map.get(player)?.get(owner) ?? [])]
}

export function comparePlayers(events, a, b) {
  const recent = events.filter((e) => {
    const other = e.participantId === a ? b : e.participantId === b ? a : null
    return other && (e.rival_id === other || (e.isConquest && e.owner_id === other) ||
      (e.crown_changed && e.previousChampionId === other))
  })
  const duels = recent.filter((e) => e.rival_id && [a, b].includes(e.rival_id))
  const conquered = conquestMap(recent)
  function side(id, other) {
    return {
      id, ...duelStats(duels, id), conquests: conquered(id, other),
      stolen: recent.filter((e) => e.participantId === id && e.crown_changed && e.previousChampionId === other).length,
    }
  }
  return { left: side(a, b), right: side(b, a), recent: recent.slice(0, 6) }
}
