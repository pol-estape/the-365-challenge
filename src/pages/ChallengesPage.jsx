import { Search, Swords } from 'lucide-react'
import { useState } from 'react'
import ChallengeCard from '../components/ChallengeCard.jsx'
import Proposals from '../components/Proposals.jsx'
import Duels from '../components/Duels.jsx'
import PageHeading from '../components/PageHeading.jsx'
import { useCompetition } from '../hooks/useCompetition.js'

function searchKey(value) {
  return value.toLocaleLowerCase('ca').normalize('NFD').replace(/\p{Diacritic}/gu, '')
}

export default function ChallengesPage() {
  const { categories, currentChallenges, participantById } = useCompetition()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const search = searchKey(query.trim())
  const results = currentChallenges.filter((challenge) => {
    const text = `${challenge.title} ${participantById[challenge.ownerId].name} ${participantById[challenge.championId].name}`
    return (!category || challenge.categoryId === category) && searchKey(text).includes(search)
  })

  return (
    <>
      <PageHeading icon={Swords} title="Reptes" description="Consulta els rècords vigents i tria quina corona vols conquerir." />
      <Proposals />
      <Duels />
      <div className="mb-5 flex flex-wrap items-end gap-3">
        <label className="min-w-[13rem] flex-1 text-sm font-semibold text-muted">
          Cerca un repte
          <span className="field mt-1.5 flex items-center gap-2.5 px-3">
            <Search size={17} aria-hidden="true" />
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nom del repte o del participant" className="min-w-0 flex-1 py-2.5 text-ink outline-none placeholder:text-muted" />
          </span>
        </label>
        <label className="text-sm font-semibold text-muted">
          Categoria
          <select value={category} onChange={(event) => setCategory(event.target.value)} className="field mt-1.5 block min-w-40 px-3 py-2.5 text-ink">
            <option value="">Totes les categories</option>
            {categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
      </div>
      <p className="mb-4 text-sm text-muted" role="status">{results.length === 1 ? '1 repte' : `${results.length} reptes`}</p>
      {results.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {results.map((challenge) => <ChallengeCard key={challenge.id} challenge={challenge} />)}
        </div>
      ) : <p className="panel p-6 text-muted">{currentChallenges.length ? 'Cap repte coincideix amb la cerca.' : 'Encara no hi ha reptes en aquesta temporada.'}</p>}
    </>
  )
}
