import { useState } from 'react'
import { useCompetition } from '../hooks/useCompetition.js'
import { formatRecord } from '../utils/competition.js'
import GameForm, { DecisionForm } from './GameForm.jsx'

const modes = { high: 'Marca més alta', low: 'Marca més baixa', duel: 'Enfrontament directe' }

function ProposalForm() {
  const { categories } = useCompetition()
  const [mode, setMode] = useState('high')
  if (!categories.length) return <p>Cal que l’administrador afegeixi categories a l’edició.</p>
  return (
    <GameForm action="propose_challenge" submit="Envia la proposta" params={(form) => ({
      title: form.get('title'), description: form.get('description'), category: form.get('category'),
      rules: form.get('rules'), mode, unit: form.get('unit'), initial: form.get('initial'),
    })}>
      <label>Nom<input required name="title" /></label>
      <label>Descripció<textarea required name="description" /></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>Categoria<select name="category">{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label>Modalitat<select value={mode} onChange={(e) => setMode(e.target.value)}>
          {Object.entries(modes).map(([key, title]) => <option key={key} value={key}>{title}</option>)}
        </select></label>
        {mode !== 'duel' && <>
          <label>Unitat de mesura<input required name="unit" placeholder="p. ex. punts, rep. o «time» (segons)" /></label>
          <label>Marca inicial<input required name="initial" type="number" step="any" min="0" /></label>
        </>}
      </div>
      <label>Normes<textarea required rows={4} name="rules" /></label>
      <p className="text-muted">Les normes queden fixades quan comença la competició.</p>
    </GameForm>
  )
}

export default function Proposals({ admin = false }) {
  const { proposals, participantById, currentChallenges, categoryById, me, season } = useCompetition()
  const list = proposals.filter((p) => admin ? p.state === 'pending' : p.owner_id === me.id && p.state !== 'approved')
  const used = currentChallenges.filter((c) => c.ownerId === me.id).length + list.filter((p) => p.state === 'pending').length
  return (
    <section className="game-panel mb-5">
      <h2>{admin ? 'Propostes pendents' : `Els meus reptes · ${used} de 3`}</h2>
      {admin && !list.length && <p className="text-muted">No hi ha propostes pendents.</p>}
      {!admin && !season.closed && used < 3 && <details>
        <summary className="cursor-pointer font-bold text-accent">+ Proposa un repte</summary>
        <div className="mt-4"><ProposalForm /></div>
      </details>}
      {list.map((p) => (
        <details key={p.id} className="border-t border-line pt-3">
          <summary className="cursor-pointer font-bold">{p.title} · {admin ? participantById[p.owner_id].name : p.state === 'pending' ? 'Pendent' : 'Rebutjat'}</summary>
          <div className="mt-3 grid gap-3">
            <p className="text-muted">{categoryById[p.category_id].name} · {modes[p.mode]} {p.unit && formatRecord(p.initial_record, p.unit)}</p>
            <p>{p.description}</p>
            <p className="whitespace-pre-line">{p.rules}</p>
            {p.reason && <p>Motiu del rebuig · {p.reason}</p>}
            {admin && !season.closed && <DecisionForm proposal={p.id} />}
          </div>
        </details>
      ))}
    </section>
  )
}
