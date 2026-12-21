import { ShieldCheck } from 'lucide-react'
import { useSearchParams } from 'react-router'
import ResultReview, { neutral } from '../components/ResultReview.jsx'
import PageHeading from '../components/PageHeading.jsx'
import { useCompetition } from '../hooks/useCompetition.js'
import { useOnlineStatus } from '../hooks/usePwa.js'

export default function ReviewsPage() {
  const { results, me, currentChallenges, refresh, connection } = useCompetition()
  const online = useOnlineStatus()
  const offline = !online || connection === 'offline'
  const [params, setParams] = useSearchParams()
  const filter = params.get('estat') || 'pending'
  const challenge = params.get('repte') || ''
  const attempt = params.get('intent')
  const list = results.filter((r) => {
    if (attempt && attempt !== r.id) return false
    if (challenge && challenge !== r.challenge_id) return false
    if (filter === 'all') return true
    if (['witness', 'proof', 'duel'].includes(filter)) {
      if (r.state !== 'pending') return false
      if (filter === 'witness') return r.witnessIds.includes(me.id)
      if (filter === 'proof') return neutral(r, me.id) && r.proofs.length
      return r.kind === 'duel'
    }
    return r.state === filter
  })

  return (
    <>
      <PageHeading icon={ShieldCheck} title="Validacions" description="Consulta els resultats i revisa els que has presenciat o que inclouen proves." />
      {attempt && <button type="button" className="text-link mb-4" onClick={() => setParams({ estat: 'all', repte: challenge })}>Mostra tots els intents del repte</button>}
      <div className="game-form mb-5 items-end sm:grid-cols-[1fr_1fr_auto]">
        <label>Mostra<select value={filter} onChange={(e) => setParams({ estat: e.target.value, repte: challenge })}>
          <option value="pending">Pendents de validació</option>
          <option value="witness">Em toca confirmar com a testimoni</option>
          <option value="proof">Proves pendents de revisar</option>
          <option value="duel">Duels pendents de validar</option>
          <option value="approved">Validats</option>
          <option value="rejected">Rebutjats</option>
          <option value="disputed">Desacords pendents</option>
          <option value="all">Tots els resultats</option>
        </select></label>
        <label>Repte<select value={challenge} onChange={(e) => setParams({ estat: filter, repte: e.target.value })}>
          <option value="">Tots els reptes</option>
          {currentChallenges.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select></label>
        <button type="button" className="primary-button" disabled={offline} onClick={refresh}>Actualitza</button>
      </div>
      <div className="grid items-start gap-4 xl:grid-cols-2">
        {list.map((r) => <ResultReview key={r.id} result={r} />)}
        {!list.length && <p className="game-panel">No hi ha resultats amb aquests filtres.</p>}
      </div>
    </>
  )
}
