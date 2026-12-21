function compareScores(a, b) {
  return b.points - a.points || b.crowns - a.crowns || b.conquests - a.conquests
}

export function rankParticipants(participants, scores) {
  const byId = Object.fromEntries(scores.map((score) => [score.participant_id, score]))
  const ranked = participants.map((person) => {
    const { points, crowns, conquests } = byId[person.id]
    return { ...person, points, crowns, conquests }
  }).sort((a, b) => compareScores(a, b) || a.name.localeCompare(b.name, 'ca'))

  let position = 1
  return ranked.map((person, index) => {
    if (index && compareScores(person, ranked[index - 1])) position = index + 1
    return { ...person, position }
  })
}

const numberFormat = new Intl.NumberFormat('ca', { minimumGroupingDigits: 1 })
const dateFormat = new Intl.DateTimeFormat('ca', { day: 'numeric', month: 'short', timeZone: 'Europe/Madrid' })

export function formatDate(date) {
  return dateFormat.format(new Date(date))
}

export function formatRecord(record, unit) {
  if (record == null) return 'Duel'
  if (unit !== 'time') return `${numberFormat.format(record)} ${unit}`

  const minutes = Math.floor(record / 60)
  const seconds = record % 60
  return minutes ? `${minutes}:${seconds.toLocaleString('ca', { minimumIntegerDigits: 2 })} min` : `${seconds} s`
}
