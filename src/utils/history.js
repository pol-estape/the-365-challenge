const monthInMadrid = new Intl.DateTimeFormat('ca', { month: '2-digit', timeZone: 'Europe/Madrid' })

export function matchesHistoryFilters(filters, { player, rival, medal, crown, date }) {
  if (filters.participant && filters.participant !== player && filters.participant !== rival) return false
  if (filters.type === 'medal' && !medal) return false
  if (filters.type === 'crown' && !crown) return false
  return !filters.month || monthInMadrid.format(new Date(date)) === filters.month
}
