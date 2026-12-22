// Les classificacions oficials provenen de PostgreSQL. Reproduïm els esdeveniments
// validats per calcular els gràfics, les ratxes i els períodes de regnat.
const day = 86400000
const madrid = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid' })
const iso = (ms) => new Date(ms).toISOString()

export function leagueStats(league, participants, season) {
  const { matches, medals, awards, ranking } = league
  const byId = Object.fromEntries(medals.map((m) => [m.id, m]))
  const games = matches
    .filter((g) => g.status === 'finished')
    .sort((a, b) => a.finished.localeCompare(b.finished) || a.id - b.id)
  const start = Date.parse(season.year + '-01-01T00:00:00+01:00')
  const end = Date.parse(season.year + '-12-31T23:59:59.999+01:00')
  const stop = season.closed ? end + 1 : Math.min(end, Date.parse(league.as_of || new Date().toISOString()))
  const active = medals.filter((m) => participants.every((p) => m.votes.includes(p.id)))
  const activity = games
    .map((g) => ({
      id: g.id,
      date: g.finished,
      participantId: g.winner,
      participant_id: g.winner,
      challengeId: g.medal,
      challenge_id: g.medal,
      owner_id: byId[g.medal].leader,
      rival_id: g.winner === g.defender ? g.challenger : g.defender,
      duelKind: g.crown ? 'crown' : 'medal',
      duel_result: g.winner === g.defender ? 'defender' : 'challenger',
      previousChampionId: g.defender,
      crown_changed: g.transferred,
      isConquest: g.earned,
      is_conquest: g.earned,
      recovered:
        g.transferred &&
        (byId[g.medal].leader === g.winner ||
          games.some(
            (old) =>
              old.medal === g.medal &&
              old.finished < g.finished &&
              old.transferred &&
              old.winner === g.winner,
          )),
    }))
    .reverse()
  const leaderboard = ranking.map((r) => ({
    ...participants.find((p) => p.id === r.participant_id),
    ...r,
    conquests: r.medals,
    crowns: active.filter((m) => m.champion === r.participant_id).length,
  }))
  const dates = new Set([season.year + '-01-01', ...awards.map((a) => madrid.format(new Date(a.finished)))])
  if (season.closed) dates.add(season.year + '-12-31')
  const history = participants.map((p) => ({ participant_id: p.id, history: [] }))
  for (const date of [...dates].sort()) {
    if (!season.active && !season.closed) break
    const rows = history.map((row) => {
      const list = awards.filter(
        (a) => a.winner === row.participant_id && madrid.format(new Date(a.finished)) <= date,
      )
      const points = list.reduce((n, a) => n + a.value + a.first_bonus, 0)
      return { row, points, count: list.length, last: list.at(-1)?.finished ?? '~' }
    })
    for (const r of rows) {
      const final =
        season.closed &&
        date === season.year + '-12-31' &&
        ranking.find((p) => p.participant_id === r.row.participant_id)
      const ahead = rows.filter(
        (o) =>
          o.points > r.points ||
          (o.points === r.points && (o.count > r.count || (o.count === r.count && o.last < r.last))),
      )
      r.row.history.push({
        day: date,
        points: final ? final.points : r.points,
        position: final ? final.position : ahead.length + 1,
      })
    }
  }

  const insights = participants.map(({ id }) => {
    const own = active.filter((m) => m.leader === id)
    const reigns = new Map(own.map((m) => [m.id, start]))
    let fortress = own.length === 3 ? start : null
    const rivals = new Map(),
      types = new Set(),
      failures = new Map()
    let streak = 0,
      captures = 0,
      reviews = 0,
      longest = 0,
      total = 0
    const trophies = {}
    function progress(name, n, goal, time) {
      const row = (trophies[name] ??= { progress: 0, goal })
      row.progress = Math.max(row.progress, Math.min(n, goal))
      if (n >= goal && !row.earned_at && time <= stop) row.earned_at = iso(time)
    }
    function reign(until, since) {
      const days = Math.floor((until - since) / day)
      total += days
      longest = Math.max(days, longest)
      progress('Llarga vida al rei', days, 100, since + 100 * day)
    }
    function checkFortress(until) {
      if (fortress !== null)
        progress('Fortalesa', Math.floor((until - fortress) / day), 90, fortress + 90 * day)
    }
    const crownGoal = Math.min(5, Math.max(1, active.length))
    progress('Conqueridor', own.length, crownGoal, start)
    for (const g of games) {
      const t = Date.parse(g.finished)
      const m = byId[g.medal]
      if (g.review?.by === id) progress('Àrbitre', ++reviews, 10, Date.parse(g.review.at))
      if ([g.challenger, g.defender].includes(id)) {
        streak = g.winner === id ? streak + 1 : 0
        progress('Invicte', streak, 5, t)
      }
      if (g.challenger === id && !g.crown) {
        if (!g.earned) failures.set(m.id, (failures.get(m.id) || 0) + 1)
        else {
          captures++
          progress('Primera sang', captures, 1, t)
          progress('Col·leccionista', captures, 10, t)
          rivals.set(m.leader, (rivals.get(m.leader) || 0) + 1)
          progress('Destronador', rivals.get(m.leader), 3, t)
          types.add(m.value)
          progress('Multidisciplinari', types.size, 3, t)
          if (failures.get(m.id) >= 5) progress('Perseverant', 1, 1, t)
        }
      }
      if (g.transferred && g.defender === id) {
        reign(t, reigns.get(m.id))
        reigns.delete(m.id)
        if (m.leader === id) {
          checkFortress(t)
          fortress = null
        }
      }
      if (g.transferred && g.winner === id) {
        if (activity.find((e) => e.id === g.id)?.recovered) progress('La revenja', 1, 1, t)
        reigns.set(m.id, t)
        progress('Conqueridor', reigns.size, crownGoal, t)
        if (m.leader === id && own.length === 3 && own.every((x) => reigns.has(x.id))) fortress = t
      }
    }
    if (stop >= start) {
      for (const since of reigns.values()) reign(stop, since)
      checkFortress(stop)
    }
    return { participant_id: id, medals: trophies, longest_reign: longest, reign_days: total }
  })
  return {
    activity,
    conquestHistory: activity.filter((e) => e.isConquest),
    leaderboard,
    insights,
    history,
    currentChallenges: medals,
    bests: [],
    results: matches
      .filter((g) => g.report)
      .map((g) => ({ participant_id: g.challenger, defender_id: g.defender })),
  }
}
