import { History } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import ActivityList from '../components/ActivityList.jsx'
import HistoryFilters from '../components/HistoryFilters.jsx'
import { matchesHistoryFilters } from '../utils/history.js'
import PageHeading from '../components/PageHeading.jsx'
import { useCompetition } from '../hooks/useCompetition.js'

export default function HistoryPage() {
  const { activity } = useCompetition()
  const [filters, setFilters] = useState({})
  const results = activity.filter((event) =>
    matchesHistoryFilters(filters, {
      player: event.participantId,
      rival: event.rival_id,
      medal: event.isConquest,
      crown: event.crown_changed,
      date: event.date,
    }),
  )

  return (
    <>
      <PageHeading
        icon={History}
        title="Historial d’activitat"
        description="Resultats validats, duels, rècords, corones i conquestes per data de la prova."
      />
      <Link to="/palmares" className="text-link mb-5">
        Palmarès de les edicions anteriors
      </Link>
      <HistoryFilters filters={filters} onChange={setFilters} count={results.length} />
      <div className="panel">
        <ActivityList
          events={results}
          emptyMessage={
            activity.length ? 'Cap activitat coincideix amb els filtres.' : 'Encara no hi ha activitat.'
          }
        />
      </div>
      <Link to="/validacions?estat=all" className="text-link mt-4">
        Consulta tots els intents i duels
      </Link>
    </>
  )
}
