import { categories, challenges, participants, recordAttempts, season } from '../data/competition.js'

export const participantById = Object.fromEntries(participants.map((person) => [person.id, person]))
export const categoryById = Object.fromEntries(categories.map((category) => [category.id, category]))

const standings = Object.fromEntries(challenges.map((challenge) => [
  challenge.id,
  { championId: challenge.ownerId, record: challenge.initialRecord },
]))

const timeline = [...recordAttempts].sort((a, b) => a.date.localeCompare(b.date)).map((attempt) => {
  const { championId: previousChampionId, record: previousRecord } = standings[attempt.challengeId]
  standings[attempt.challengeId] = { championId: attempt.participantId, record: attempt.record }
  return {
    ...attempt,
    previousChampionId,
    previousRecord,
    isConquest: previousChampionId !== attempt.participantId,
  }
})

export const activity = timeline.reverse()
export const conquestHistory = activity.filter((event) => event.isConquest)
export const currentChallenges = challenges.map((challenge) => ({ ...challenge, ...standings[challenge.id] }))
export const challengeById = Object.fromEntries(currentChallenges.map((challenge) => [challenge.id, challenge]))

function compareScores(a, b) {
  return b.points - a.points || b.crowns - a.crowns || b.conquests - a.conquests
}

export const leaderboard = participants.map((participant) => {
  const crowns = currentChallenges.filter((challenge) => challenge.championId === participant.id).length
  const totalConquests = conquestHistory.filter((event) => event.participantId === participant.id).length
  return {
    ...participant,
    crowns,
    conquests: totalConquests,
    points: crowns * season.crownPoints + totalConquests * season.conquestPoints,
  }
}).sort((a, b) => compareScores(a, b) || a.name.localeCompare(b.name, 'ca'))
  .map((participant, _, list) => ({
    ...participant,
    position: list.findIndex((entry) => compareScores(entry, participant) === 0) + 1,
  }))

export const numberFormat = new Intl.NumberFormat('ca', { minimumGroupingDigits: 1 })
const dateFormat = new Intl.DateTimeFormat('ca', { day: 'numeric', month: 'short', timeZone: 'UTC' })

export function formatDate(date) {
  return dateFormat.format(new Date(date))
}

export function formatRecord(record, unit) {
  if (unit !== 'time') return `${numberFormat.format(record)} ${unit}`

  const minutes = Math.floor(record / 60)
  const seconds = record % 60
  return minutes ? `${minutes}:${String(seconds).padStart(2, '0')} min` : `${seconds} s`
}
