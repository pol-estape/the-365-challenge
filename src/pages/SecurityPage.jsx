import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ArrowLeft, RefreshCw, ShieldCheck } from 'lucide-react'
import PageHeading from '../components/PageHeading.jsx'
import { useCompetition } from '../hooks/useCompetition.js'
import { getSupabase } from '../services/supabase.js'

const labels = {
  login: 'Sessió iniciada',
  recovery: 'Recuperació sol·licitada',
  failure: 'Accés fallit',
  blocked: 'Petició limitada',
  error: 'Error de recuperació',
}

const syncMessages = {
  pending: 'La importació automàtica encara no està configurada.',
  error: 'Ha fallat la importació més recent. Les dades poden ser incompletes.',
  partial: 'Hi ha un període amb dades incompletes.',
}
const madridTime = new Intl.DateTimeFormat('ca', {
  timeZone: 'Europe/Madrid',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})
const time = (value) => madridTime.format(new Date(value))
const initial = { category: '', person: '*', days: 30, alerts: false, ip: '', page: 0 }

function AccessEvent({ event, names, filterIp }) {
  const unknown = !event.participant
  const restricted = event.kind === 'blocked'
  return (
    <li className="grid gap-2 p-4 text-sm sm:grid-cols-[1fr_1fr_1fr] sm:gap-4 sm:p-5">
      <div>
        <p className={event.kind === 'login' ? 'font-bold text-emerald-800' : 'font-bold'}>
          {labels[event.kind]}
          {restricted && (event.recovery ? ' · Recuperació' : ' · Accés')}
        </p>
        <time className="text-xs text-muted" dateTime={event.time}>
          {time(event.time)} · HTTP {event.status}
        </time>
      </div>
      <div>
        <p className="font-semibold">{unknown ? 'Compte desconegut' : names[event.participant]?.name}</p>
        <p className="text-xs text-muted">
          {event.kind === 'login'
            ? 'Compte autenticat'
            : unknown
              ? 'Supabase no ha identificat el compte'
              : 'Compte afectat'}
        </p>
      </div>
      <div className="min-w-0">
        {event.ip ? (
          <button
            type="button"
            className="break-all text-left font-mono font-semibold text-accent hover:underline"
            aria-label={'Filtra per IP ' + event.ip}
            onClick={() => filterIp(event.ip)}
          >
            {event.ip}
          </button>
        ) : (
          'IP no disponible'
        )}
        <p className="text-xs text-muted">
          {event.device} · {event.browser}
        </p>
      </div>
      {(event.frequent || event.shared.length > 0) && (
        <div className="rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-950 sm:col-span-3">
          {event.frequent && (
            <p>
              <strong>Peticions repetides.</strong> Almenys 5 intents fallits o peticions de recuperació des
              d’aquesta IP en una hora.
            </p>
          )}
          {event.shared.length > 0 && (
            <p>
              <strong>Coincidència d’IP.</strong> En els darrers 30 dies també han iniciat sessió des
              d’aquesta IP{' '}
              {event.shared
                .map((id) => names[id]?.name)
                .filter(Boolean)
                .join(', ')}
              .
            </p>
          )}
        </div>
      )}
    </li>
  )
}

export default function SecurityPage() {
  const { season, role, participants, participantById } = useCompetition()
  const [filters, setFilters] = useState(initial)
  const [ip, setIp] = useState('')
  const [retry, setRetry] = useState(0)
  const [result, setResult] = useState(null)
  const year = season.year

  useEffect(() => {
    if (role !== 'admin') return
    const controller = new AbortController()
    const { signal } = controller
    let busy = false
    async function read() {
      if (busy || document.hidden) return
      busy = true
      try {
        const { data } = await getSupabase()
          .rpc('security_history', {
            y: year,
            category: filters.category || null,
            person: filters.person === '*' ? null : filters.person,
            days: filters.days,
            alerts_only: filters.alerts,
            ip_filter: filters.ip || null,
            page_no: filters.page,
          })
          .abortSignal(signal)
          .throwOnError()
        if (!signal.aborted && !document.hidden) setResult({ data, filters })
      } catch (error) {
        if (!signal.aborted && !document.hidden)
          setResult({
            error:
              error.code === '42501'
                ? 'Cal ser administrador de l’edició vigent per consultar aquest historial.'
                : error.code === 'PGRST202'
                  ? 'L’historial encara no està activat a Supabase. Cal aplicar la migració de seguretat.'
                  : 'No s’ha pogut consultar l’historial. Torna-ho a provar.',
            filters,
          })
      } finally {
        busy = false
      }
    }
    function onVisibilityChange() {
      if (document.hidden) setResult(null)
      else read()
    }
    read()
    const timer = setInterval(read, 60000)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      controller.abort()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [year, role, filters, retry])

  if (role !== 'admin') return null
  const current = result?.filters === filters ? result : null
  const data = current?.data
  function update(patch) {
    setFilters((prev) => ({ ...prev, page: 0, ...patch }))
  }
  function filterIp(value) {
    setIp(value)
    update({ ip: value })
  }

  return (
    <>
      <Link to="/administracio" className="text-link mb-4">
        <ArrowLeft size={16} /> Administració
      </Link>
      <PageHeading
        compact
        icon={ShieldCheck}
        title="Historial d’accessos"
        description="Només per a administradors · Hora peninsular · Últims 30 dies"
      />
      <section className="game-panel mb-4" aria-label="Filtres de seguretat">
        <p>
          Les recuperacions indiquen el compte afectat. Una mateixa IP pot correspondre a diverses persones i
          no identifica qui ha fet la petició.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <label>
            Període
            <select
              className="field mt-1 w-full p-2"
              value={filters.days}
              onChange={(e) => update({ days: Number(e.target.value) })}
            >
              <option value="1">Últimes 24 hores</option>
              <option value="7">Últims 7 dies</option>
              <option value="30">Últims 30 dies</option>
            </select>
          </label>
          <label>
            Activitat
            <select
              className="field mt-1 w-full p-2"
              value={filters.category}
              onChange={(e) => update({ category: e.target.value })}
            >
              <option value="">Tota l’activitat</option>
              {Object.entries(labels).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Compte
            <select
              className="field mt-1 w-full p-2"
              value={filters.person}
              onChange={(e) => update({ person: e.target.value })}
            >
              <option value="*">Tots els comptes</option>
              <option value="">Compte desconegut</option>
              {participants.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            filterIp(ip.trim())
          }}
        >
          <input
            type="search"
            autoComplete="off"
            className="field min-w-0 flex-1 p-2"
            aria-label="Adreça IP"
            placeholder="Adreça IP"
            maxLength={45}
            value={ip}
            onChange={(e) => {
              setIp(e.target.value)
              if (!e.target.value) update({ ip: '' })
            }}
          />
          <button className="primary-button">Filtra</button>
        </form>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              className="size-4 accent-accent"
              checked={filters.alerts}
              onChange={(e) => update({ alerts: e.target.checked })}
            />{' '}
            Només alertes
          </label>
          <button
            type="button"
            className="text-link"
            onClick={() => {
              setFilters(initial)
              setIp('')
            }}
          >
            Neteja els filtres
          </button>
        </div>
      </section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm">
        <p>{data?.through ? 'Registres fins al ' + time(data.through) : 'Importació cada 5 minuts'}</p>
        <button
          type="button"
          className="text-link"
          onClick={() => {
            setResult(null)
            setRetry((v) => v + 1)
          }}
        >
          <RefreshCw size={15} /> Actualitza
        </button>
      </div>
      {!current && <p role="status">Carregant l’historial…</p>}
      {current?.error && (
        <p className="game-panel" role="alert">
          {current.error}
        </p>
      )}
      {data && (
        <>
          {syncMessages[data.state] && (
            <p role="status" className="game-panel mb-3">
              {syncMessages[data.state]}
            </p>
          )}
          <section className="panel" aria-label="Registres d’accés">
            <h2 className="border-b border-line p-4 font-bold">
              {data.count} registres · {data.alerts} amb alerta
            </h2>
            {data.events.length ? (
              <ol className="divide-y divide-line">
                {data.events.map((event, i) => (
                  <AccessEvent key={i} event={event} names={participantById} filterIp={filterIp} />
                ))}
              </ol>
            ) : (
              <p className="p-4 text-sm">No hi ha registres amb aquests filtres.</p>
            )}
          </section>
          {(filters.page > 0 || data.count > 50) && (
            <nav aria-label="Pàgines de l’historial" className="my-4 flex justify-between text-sm">
              <button
                type="button"
                className="text-link disabled:opacity-40"
                disabled={!filters.page}
                onClick={() => update({ page: filters.page - 1 })}
              >
                Anterior
              </button>
              <span>Pàgina {filters.page + 1}</span>
              <button
                type="button"
                className="text-link disabled:opacity-40"
                disabled={(filters.page + 1) * 50 >= data.count}
                onClick={() => update({ page: filters.page + 1 })}
              >
                Següent
              </button>
            </nav>
          )}
        </>
      )}
    </>
  )
}
