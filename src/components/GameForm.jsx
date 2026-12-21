import { useState } from 'react'
import { useCompetition } from '../hooks/useCompetition.js'
import { useOnlineStatus } from '../hooks/usePwa.js'
import { getSupabase } from '../services/supabase.js'

export default function GameForm({ action, submit, children, run, params, extra }) {
  const { season, saved, connection } = useCompetition()
  const online = useOnlineStatus()
  const offline = !online || connection === 'offline'
  const [busy, setBusy] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')

  async function send(event) {
    event.preventDefault()
    if (busy) return
    if (offline) {
      setError('Sense connexió: no pots registrar ni validar resultats oficials fins que recuperis internet.')
      return
    }
    const element = event.currentTarget
    const form = new FormData(element)
    setBusy(true)
    setSuccess(false)
    setError('')
    try {
      if (run) await run(form)
      else await getSupabase().rpc(action, { y: season.year, ...params(form) }).throwOnError()
      element.reset()
      setSuccess(true)
      saved()
    } catch (err) {
      setError(err.name === 'AbortError' ? 'Pujada cancel·lada.' : err.code === 'P0001' || (!err.code && err instanceof Error)
        ? err.message : 'No s’ha pogut desar. Revisa les dades i torna-ho a provar.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="game-form" onSubmit={send} onChange={() => setSuccess(false)}>
      {offline && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-900">Sense connexió: no pots registrar ni validar resultats oficials fins que recuperis internet.</p>}
      <fieldset disabled={busy || offline} className="grid gap-4">
        {children}
        <div className="game-actions">
          <button type="submit" className="primary-button">{busy ? 'Desant…' : error ? 'Torna-ho a provar' : submit}</button>
        </div>
      </fieldset>
      {busy && extra}
      {success && <p role="status" className="font-semibold text-emerald-800">{run ? 'Resultat enviat a validar.' : 'Canvis desats.'}</p>}
      {error && <p role="alert" className="font-semibold text-red-800">{error}</p>}
    </form>
  )
}

export function DecisionForm({ proposal, result, resolve = false }) {
  const [approve, setApprove] = useState(true)
  return (
    <GameForm action={proposal ? 'review_challenge' : 'review_result'}
      submit={resolve ? 'Resol el desacord' : approve ? 'Confirma' : 'Rebutja'}
      params={(form) => ({
        ...(proposal ? { proposal } : { result_id: result, resolve }),
        approve, reason: form.get('reason') || null,
      })}>
      <label>{resolve ? 'Resolució administrativa' : 'Decisió'}
        <select value={String(approve)} onChange={(event) => setApprove(event.target.value === 'true')}>
          <option value="true">Aprovar</option>
          <option value="false">Rebutjar</option>
        </select>
      </label>
      {(!approve || resolve) && <label>Motiu<textarea required name="reason" /></label>}
    </GameForm>
  )
}
