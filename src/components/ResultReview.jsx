import { useState } from 'react'
import { Link } from 'react-router'
import { useCompetition } from '../hooks/useCompetition.js'
import { externalLink, viewProof } from '../services/proofs.js'
import { formatRecord } from '../utils/competition.js'
import { DecisionForm } from './GameForm.jsx'

const states = { pending: 'Pendent de validació', approved: 'Validat', rejected: 'Rebutjat', disputed: 'En revisió per desacord' }
const tones = { pending: '', approved: 'tone-green', rejected: 'tone-red', disputed: 'tone-violet' }
const dateTime = (date) => new Date(date).toLocaleString('ca', { timeZone: 'Europe/Madrid' })

export function Proof({ proof }) {
  const [src, setSrc] = useState('')
  const [error, setError] = useState('')
  const video = proof.mime?.startsWith('video/')
  if (proof.url) {
    try {
      const url = new URL(externalLink(proof.url))
      return <a className="text-link" href={url.href} target="_blank" rel="noopener noreferrer">
        Obre la prova {proof.position} · {url.hostname} ↗
      </a>
    } catch {
      return <p role="alert">L’enllaç de la prova no és vàlid.</p>
    }
  }

  async function open() {
    setError('')
    try {
      setSrc(await viewProof(proof.path))
    } catch (err) {
      setError(err?.message?.includes('connexió') ? err.message : 'No s’ha pogut obrir la prova. Torna-ho a provar.')
    }
  }

  return (
    <div>
      <button type="button" className="text-link" onClick={open}>{src ? 'Renova l’accés' : video ? 'Mostra el vídeo' : 'Mostra la foto'} · {(proof.bytes / 1048576).toFixed(2)} MB</button>
      {src && (video
        ? <video key={src} className="mt-2 max-h-96 max-w-full rounded-lg" src={src} controls playsInline preload="none" onError={() => setError('No s’ha pogut carregar el vídeo. Renova l’accés i torna-ho a provar.')} />
        : <img className="mt-2 max-h-96 max-w-full rounded-lg" src={src} loading="lazy" alt={`Prova ${proof.position}`} onError={() => setError('No s’ha pogut carregar la imatge. Renova l’accés i torna-ho a provar.')} />)}
      {error && <p role="alert" className="mt-1 text-red-800">{error}</p>}
    </div>
  )
}

export function neutral(result, id) {
  return result.participant_id !== id && result.defender_id !== id
}

export default function ResultReview({ result: r, resolve = false }) {
  const { challengeById, participantById, me, season, role } = useCompetition()
  const challenge = challengeById[r.challenge_id]
  const name = (id) => participantById[id].name
  const winner = r.duel_result === 'challenger' ? r.participant_id : r.defender_id
  const canVote = neutral(r, me.id) && season.active && (resolve
    ? role === 'admin' && r.state === 'disputed'
    : !r.decision?.resolved && r.state !== 'disputed' && !r.reviews.some((v) => v.validator_id === me.id)
      && (r.witnessIds.includes(me.id) || r.proofs.length > 0))

  return (
    <article className="game-panel">
      <div className="game-actions justify-between">
        <Link className="text-link" to={`/reptes/${challenge.id}`}>{challenge.title}</Link>
        <span className={`category-tag ${tones[r.state]}`}>{states[r.state]}</span>
      </div>
      <div>
        <h2>{name(r.participant_id)} {r.defender_id && `contra ${name(r.defender_id)}`} · {r.kind === 'record'
          ? formatRecord(r.record, challenge.unit) : r.duel_result === 'draw' ? 'Empat' : `Guanya ${name(winner)}`}</h2>
        <p className="mt-1 text-muted">{dateTime(r.occurred_at)} · Hora de Madrid</p>
        {r.comments && <p className="mt-2 whitespace-pre-line">{r.comments}</p>}
      </div>
      {r.witnessIds.length > 0 && <p>Testimonis · {r.witnessIds.map(name).join(', ')}</p>}
      {r.proofs.map((p) => <Proof key={p.position} proof={p} />)}
      {r.reviews.map((v) => <p key={`${v.validator_id}-${v.resolution}`} className="text-muted">
        {v.resolution && 'Resolució · '}{name(v.validator_id)} · {states[v.decision]} · {dateTime(v.reviewed_at)} {v.notes && '· ' + v.notes}
      </p>)}
      {!r.reviews.length && r.decision && <p className="text-muted">{name(r.decision.validator_id)} · {dateTime(r.decision.validated_at)} {r.decision.notes}</p>}
      {canVote && <details>
        <summary className="cursor-pointer font-bold text-accent">{resolve ? 'Resol el desacord' : r.state === 'pending' ? 'Revisa el resultat' : 'Afegeix la teva valoració'}</summary>
        <p className="my-3 whitespace-pre-line text-muted">{challenge.rules}</p>
        <DecisionForm result={r.id} resolve={resolve} />
      </details>}
      {resolve && !neutral(r, me.id) && <p>Ho ha de resoldre un altre administrador neutral.</p>}
    </article>
  )
}
