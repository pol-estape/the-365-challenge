import { Settings } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Navigate } from 'react-router'
import PageHeading from '../components/PageHeading.jsx'
import Proposals from '../components/Proposals.jsx'
import ResultReview from '../components/ResultReview.jsx'
import { useCompetition } from '../hooks/useCompetition.js'
import { getSupabase } from '../services/supabase.js'

function StorageUsage() {
  const { season } = useCompetition()
  const [mb, setMb] = useState(null)
  useEffect(() => {
    getSupabase().rpc('proof_usage', { y: season.year }).then(({ data, error }) => setMb(error ? -1 : data / 1048576))
  }, [season.year])
  return (
    <section className="game-panel mb-5">
      <h2>Emmagatzematge de proves</h2>
      {mb == null ? 'Calculant…' : mb < 0 ? 'No s’ha pogut consultar l’espai.' : <>
        <p>{mb.toLocaleString('ca', { maximumFractionDigits: 2 })} MB en totes les edicions · Avís als 800 MB</p>
        <progress value={Math.min(800, mb)} max="800" aria-label="Espai utilitzat fins a l’avís" className="w-full accent-accent" />
        {mb > 800 && <strong role="alert" className="text-red-800">S’han superat els 800 MB. Revisa l’espai disponible a Supabase.</strong>}
      </>}
    </section>
  )
}

export default function AdminPage() {
  const { role, results } = useCompetition()
  if (role !== 'admin') return <Navigate to="/" replace />
  const disputes = results.filter((r) => r.state === 'disputed')
  return <>
    <PageHeading icon={Settings} title="Administració" description="Revisa les propostes, les proves emmagatzemades i els desacords de l’edició." />
    <StorageUsage />
    <Proposals admin />
    <h2 className="mb-3 text-xl font-bold">Desacords pendents · {disputes.length}</h2>
    <div className="grid gap-4">{disputes.map((r) => <ResultReview key={r.id} result={r} resolve />)}</div>
  </>
}
