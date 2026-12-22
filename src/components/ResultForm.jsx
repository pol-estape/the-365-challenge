import { useEffect, useRef, useState } from 'react'
import { useCompetition } from '../hooks/useCompetition.js'
import { saveResult } from '../services/proofs.js'
import GameForm from './GameForm.jsx'

function localDay(value) {
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 23)
}

export default function ResultForm({ challenge, duel }) {
  const { participants, me, season, participantById, league } = useCompetition()
  const [links, setLinks] = useState([''])
  const [files, setFiles] = useState([])
  const [progress, setProgress] = useState(0)
  const controller = useRef()
  const requestId = useRef(null)
  const excluded = duel ? [duel.challenger_id, duel.defender_id] : [me.id]
  useEffect(() => () => controller.current?.abort(), [])

  async function submit(form) {
    const witnesses = form.getAll('witness')
    const urls = links.map((url) => url.trim()).filter(Boolean)
    if (!witnesses.length && !files.length && !urls.length) throw new Error('Selecciona un testimoni o adjunta una prova.')
    controller.current = new AbortController()
    requestId.current ??= crypto.randomUUID()
    setProgress(0)
    await saveResult(league ? {
      y: season.year, game: duel.id, request_id: requestId.current,
      victor: form.get('outcome') === 'challenger' ? duel.challenger_id : duel.defender_id,
      witnesses, links: urls, comments: form.get('comments'),
    } : {
      y: season.year, challenge: challenge.id, request_id: requestId.current,
      happened: new Date(form.get('happened')).toISOString(),
      mark: form.get('mark'), comments: form.get('comments'), duel: duel?.id ?? null,
      outcome: form.get('outcome'), witnesses, links: urls,
    }, files, controller.current.signal, setProgress)
    requestId.current = null
    setFiles([])
    setLinks([''])
  }

  return (
    <GameForm submit="Envia a validar" run={submit} extra={
      <div className="game-actions" role="status">
        {progress < 100 ? <>
          <progress value={progress} max="100" aria-label="Progrés de la pujada" /> {progress} %
          <button type="button" className="text-link" onClick={() => controller.current?.abort()}>Cancel·la</button>
        </> : 'Registrant el resultat…'}
      </div>
    }>
      {duel ? <label>Resultat del duel<select name="outcome" required defaultValue="">
        <option value="" disabled>Tria el resultat</option>
        <option value="challenger">Guanya {participantById[duel.challenger_id].name}</option>
        <option value="defender">Guanya {participantById[duel.defender_id].name}</option>
        {!league && <option value="draw">Empat</option>}
      </select></label> :
        <label>Resultat ({challenge.unit === 'time' ? 'segons' : challenge.unit})
          <input required type="number" step="any" min="0" name="mark" />
        </label>}
      {!league && <label>Data i hora local de la prova
        <input required type="datetime-local" step="any" name="happened" defaultValue={localDay(Date.now())} />
      </label>}
      <label>Comentaris<textarea name="comments" rows={2} /></label>
      <fieldset>
        <legend>Qui ho ha presenciat?</legend>
        <p className="my-2 text-muted">Cal almenys un testimoni neutral o una prova. Pots combinar-los.</p>
        <div className="grid gap-2 min-[360px]:grid-cols-2">
          {participants.filter((p) => !excluded.includes(p.id)).map((p) =>
            <label key={p.id}><input type="checkbox" name="witness" value={p.id} />{p.name}</label>)}
        </div>
      </fieldset>
      <label>Fotos o vídeos · fins a cinc proves en total
        <input type="file" multiple accept="image/jpeg,image/webp,image/png,video/mp4,video/webm"
          onChange={(e) => { setFiles([...files, ...e.target.files]); e.target.value = '' }} />
      </label>
      <p className="text-muted">JPEG, PNG o WebP fins a 2 MB després de comprimir. MP4 o WebM fins a 20 MB. Recomanem 720p. Si pesa més, afegeix un enllaç.</p>
      {files.map((file, i) => <div key={`${file.name}-${file.size}-${file.lastModified}-${i}`} className="game-actions">
        {file.name} · {(file.size / 1048576).toFixed(2)} MB
        <button type="button" className="text-link" onClick={() => setFiles(files.filter((_, n) => n !== i))}>Treu el fitxer</button>
      </div>)}
      {files.length + links.filter((url) => url.trim()).length > 5 && (
        <p role="alert" className="font-semibold text-red-800">Has seleccionat més de cinc proves. Treu-ne alguna abans d’enviar.</p>
      )}
      {links.map((url, i) => <label key={i}>Enllaç extern {i+1}
        <input type="url" value={url} placeholder="https://…" onChange={(e) => setLinks(links.map((v, n) => i === n ? e.target.value : v))} />
      </label>)}
      {links.length + files.length < 5 && <button className="text-link" type="button" onClick={() => setLinks([...links, ''])}>+ Afegeix un enllaç</button>}
      <p className="text-muted">Dona permís d’accés a qui revisarà els enllaços de Drive, YouTube o altres serveis.</p>
    </GameForm>
  )
}
