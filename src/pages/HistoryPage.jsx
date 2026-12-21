import { History } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import ActivityList from '../components/ActivityList.jsx'
import PageHeading from '../components/PageHeading.jsx'
import { useCompetition } from '../hooks/useCompetition.js'

export default function HistoryPage() {
  const { participants, activity } = useCompetition()
  const [participant, setParticipant] = useState('')
  const [type, setType] = useState('')
  const results = activity.filter((e) => (!participant || e.participantId === participant || e.rival_id === participant) && (!type || e[type]))

  return <>
    <PageHeading icon={History} title="Historial d’activitat" description="Resultats validats, duels, rècords, corones i conquestes per data de la prova." />
    <Link to="/palmares" className="text-link mb-5">Palmarès de les edicions anteriors</Link>
    <div className="game-form mb-5 items-end sm:grid-cols-2">
      <label>Participant<select value={participant} onChange={(e) => setParticipant(e.target.value)}>
        <option value="">Tots els participants</option>
        {participants.map((p) => <option value={p.id} key={p.id}>{p.name}</option>)}
      </select></label>
      <label>Activitat<select value={type} onChange={(e) => setType(e.target.value)}>
        <option value="">Tota l’activitat</option>
        <option value="crown_changed">Canvis de corona</option>
        <option value="isConquest">Conquestes</option>
        <option value="duel_result">Duels completats</option>
      </select></label>
    </div>
    <p className="mb-3 text-sm text-muted" role="status">{results.length === 1 ? '1 esdeveniment' : `${results.length} esdeveniments`}</p>
    <div className="panel"><ActivityList events={results} /></div>
    <Link to="/validacions?estat=all" className="text-link mt-4">Consulta tots els intents i duels</Link>
  </>
}
