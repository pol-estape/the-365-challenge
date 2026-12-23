import { Medal } from 'lucide-react'
import { Link, useParams } from 'react-router'
import MedalBoard from '../components/MedalBoard.jsx'
import PageHeading from '../components/PageHeading.jsx'
import { useCompetition } from '../hooks/useCompetition.js'

export default function ChallengesPage() {
  const { participantId } = useParams()
  const { participantById } = useCompetition()
  const person = Object.hasOwn(participantById, participantId) ? participantById[participantId] : null
  return (
    <>
      <PageHeading
        compact
        icon={Medal}
        title={person?.name ?? 'Reptes'}
        description="Cada líder defensa una activitat de bronze, una de plata i una d’or."
      />
      <Link to="/reglament" className="text-link mb-4">Consulta el reglament →</Link>
      <MedalBoard leaderId={person?.id} />
    </>
  )
}
