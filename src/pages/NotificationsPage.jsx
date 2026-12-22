import { useState } from 'react'
import { Link } from 'react-router'
import { Bell, Check, Crown, Medal, ShieldCheck, Swords } from 'lucide-react'
import PageHeading from '../components/PageHeading.jsx'
import { useCompetition } from '../hooks/useCompetition.js'
import { useOnlineStatus } from '../hooks/usePwa.js'
import { getSupabase } from '../services/supabase.js'

const labels = {
  lost: 'Has perdut la corona',
  recovered: 'Has recuperat la corona',
  duel: 'Has rebut una sol·licitud de duel',
  witness: 'T’han triat com a testimoni',
  proof: 'Tens una prova pendent de revisió',
  approved: 'Han validat el teu resultat',
  rejected: 'Han rebutjat el teu resultat',
  medal: 'Has desbloquejat una medalla',
}
const dateFormat = new Intl.DateTimeFormat('ca', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Madrid' })

function destination(n) {
  if (n.kind === 'medal') return `/participants/${n.participant_id}#trofeus`
  if (['lost', 'recovered', 'duel'].includes(n.kind)) return `/reptes/${n.challenge_id}`
  return `/validacions?estat=all&repte=${n.challenge_id}&intent=${encodeURIComponent(n.subject)}`
}

export default function NotificationsPage() {
  const { league, notifications, season, challengeById, saved, connection } = useCompetition()
  const online = useOnlineStatus()
  const offline = !online || connection === 'offline'
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const unread = notifications.filter((n) => !n.read_at).length
  async function mark(id) {
    if (offline) {
      setError(true)
      return
    }
    setBusy(true)
    setError(false)
    try {
      await getSupabase().rpc('read_notifications', { y: season.year, notification_id: id }).throwOnError()
      saved()
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  return <>
    <PageHeading icon={Bell} title="Notificacions" description={`Temporada ${season.year} · ${unread} sense llegir`} />
    {unread > 0 && <button type="button" className="text-link mb-4" disabled={busy || offline} onClick={() => mark(null)}>
      <Check size={17} aria-hidden="true" /> Marca-les totes com a llegides
    </button>}
    {error && <p role="alert" className="mb-4 text-red-800">{offline ? 'Cal connexió per marcar les notificacions com a llegides.' : 'No s’ha pogut desar la lectura. Torna-ho a provar.'}</p>}
    {!notifications.length ? <p className="game-panel">Encara no tens notificacions en aquesta edició.</p> :
      <ol className="panel divide-y divide-line">
        {notifications.map((n) => {
          const match = league?.matches.find(g => String(g.id) === n.subject.split(':')[0])
          const to = match ? (match.status === 'finished' ? '/historial' : n.kind === 'duel' ? '/duels' : '/validacions') : destination(n)
          const Icon = { lost: Crown, recovered: Crown, medal: Medal, duel: Swords }[n.kind] ?? ShieldCheck
          return <li key={n.id} className="flex items-start gap-3 p-4 sm:p-5">
            <span className={`icon-tile size-10 ${n.read_at ? 'tone-blue' : ''}`}><Icon size={20} aria-hidden="true" /></span>
            <div className="min-w-0 flex-1 text-sm">
              <Link to={to} className={`hover:text-accent hover:underline ${n.read_at ? 'text-muted' : 'font-bold'}`}>
                {labels[n.kind]} · {n.kind === 'medal' ? n.subject : challengeById[match?.medal ?? n.challenge_id]?.title}
              </Link>
              <p className="mt-1 text-xs text-muted">
                <time dateTime={n.created_at}>{dateFormat.format(new Date(n.created_at))}</time> · {n.read_at ? 'Llegida' : 'Sense llegir'}
              </p>
              {!n.read_at && <button type="button" className="text-link mt-2" disabled={busy || offline} onClick={() => mark(n.id)}>Marca com a llegida</button>}
            </div>
          </li>
        })}
      </ol>}
  </>
}
