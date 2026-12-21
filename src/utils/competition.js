export function rankParticipants(participants, scores) {
  const byId = Object.fromEntries(scores.map((score) => [score.participant_id, score]))
  return participants.map((person) => ({ ...person, ...byId[person.id] }))
    .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, 'ca'))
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
