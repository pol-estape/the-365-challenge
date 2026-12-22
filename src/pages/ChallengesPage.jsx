import { Link } from 'react-router'
import MedalBoard from '../components/MedalBoard.jsx'
import { ParticipantLink } from '../components/Avatar.jsx'
import { Search, Swords } from 'lucide-react'
import { useState } from 'react'
import ChallengeCard from '../components/ChallengeCard.jsx'
import Proposals from '../components/Proposals.jsx'
import Duels from '../components/Duels.jsx'
import PageHeading from '../components/PageHeading.jsx'
import { useCompetition } from '../hooks/useCompetition.js'

function searchKey(value) {
  return value
    .toLocaleLowerCase('ca')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
}

export default function ChallengesPage() {
  const { season, seasons } = useCompetition()
  const pending = season.year === 2026 && !seasons.some((s) => s.year === 2027)
  const [archive, setArchive] = useState(false)
  return (
    <>
      <PageHeading
        compact
        icon={Swords}
        title="Reptes"
        description={
          pending && !archive
            ? 'Cada líder defensa una activitat de bronze, una de plata i una d’or.'
            : 'Consulta les activitats de cada participant de l’edició ' + season.year + '.'
        }
      />
      {pending && (
        <div role="group" aria-label="Edició dels reptes" className="mb-4 flex flex-wrap gap-2">
          {['Lliga 2027', 'Reptes del 2026'].map((label, i) => (
            <button
              type="button"
              className="rounded-lg border border-line px-3 py-2 text-sm font-bold aria-pressed:bg-accent aria-pressed:text-white"
              key={label}
              aria-pressed={archive === Boolean(i)}
              onClick={() => setArchive(Boolean(i))}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {pending && !archive ? (
        <>
          <p className="mb-4 text-sm text-muted">
            Vista prèvia amb els participants del 2026. Podreu assignar els reptes quan s’activi l’edició del
            2027.{' '}
            <Link className="text-link" to="/reglament">
              Consulta el reglament →
            </Link>
          </p>
          <MedalBoard />
        </>
      ) : (
        <ArchiveChallenges />
      )}
    </>
  )
}

function ArchiveChallenges() {
  const { categories, currentChallenges, participantById, participants } = useCompetition()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const search = searchKey(query.trim())
  const results = currentChallenges.filter((challenge) => {
    const text = `${challenge.title} ${participantById[challenge.ownerId].name} ${participantById[challenge.championId].name}`
    return (!category || challenge.categoryId === category) && searchKey(text).includes(search)
  })

  return (
    <>
      <Proposals />
      <Duels />
      <div className="mb-5 flex flex-wrap items-end gap-3">
        <label className="min-w-[13rem] flex-1 text-sm font-semibold text-muted">
          Cerca un repte
          <span className="field mt-1.5 flex items-center gap-2.5 px-3">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Nom del repte o del participant"
              className="min-w-0 flex-1 py-2.5 text-ink outline-none placeholder:text-muted"
            />
          </span>
        </label>
        <label className="text-sm font-semibold text-muted">
          Categoria
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="field mt-1.5 block min-w-40 px-3 py-2.5 text-ink"
          >
            <option value="">Totes les categories</option>
            {categories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="mb-4 text-sm text-muted" role="status">
        {results.length === 1 ? '1 repte' : `${results.length} reptes`}
      </p>
      {results.length ? (
        participants.map((person) => {
          const owned = results.filter((c) => c.ownerId === person.id)
          return owned.length ? (
            <section key={person.id} className="mb-7 grid gap-3">
              <h2>
                <ParticipantLink person={person} />
              </h2>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {owned.map((challenge) => (
                  <ChallengeCard key={challenge.id} challenge={challenge} />
                ))}
              </div>
            </section>
          ) : null
        })
      ) : (
        <p className="panel p-6 text-muted">
          {currentChallenges.length
            ? 'Cap repte coincideix amb la cerca.'
            : 'Encara no hi ha reptes en aquesta temporada.'}
        </p>
      )}
    </>
  )
}
