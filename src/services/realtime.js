import { loadCompetition } from './competition.js'

let channelId = 0

// Una instància per sessió i edició, compartida per totes les rutes privades.
export function watchCompetition(client, initial, { onData, onStatus }, browser = window, load = loadCompetition) {
  const { year } = initial.competition.season
  let snapshot = initial
  let channel, retry, timer, request
  let dateCheck
  let stopped = false
  let subscribed = false
  let pending = false
  let full = false
  let failures = 0

  function schedule(force = false, delay = 180) {
    if (stopped) return
    pending = true
    full ||= force
    if (!request && !timer && browser.navigator.onLine) timer = setTimeout(sync, delay)
  }

  async function sync() {
    timer = null
    pending = false
    const reload = full
    full = false
    const controller = new AbortController()
    request = controller
    try {
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(30000)])
      const next = await load(year, signal, snapshot, reload)
      if (controller.signal.aborted) return
      if (!next) {
        stop()
        onData(null)
        return
      }
      if (next !== snapshot) onData(next.competition)
      snapshot = next
      if (subscribed && !pending) {
        failures = 0
        onStatus('connected')
      }
    } catch {
      if (controller.signal.aborted) return
      onStatus('error')
      pending = full = true
      failures++
    } finally {
      if (request === controller) {
        request = null
        if (pending) schedule(false, failures ? backoff() : 180)
      }
    }
  }

  function backoff() {
    return Math.min(30000, 1000 * 2 ** Math.min(failures - 1, 5))
  }

  function disconnect() {
    clearTimeout(retry)
    clearTimeout(timer)
    timer = null
    request?.abort()
    request = null
    subscribed = false
    const old = channel
    channel = null
    if (old) client.removeChannel(old).catch(() => {})
  }

  function lost(status) {
    disconnect()
    full = true
    if (!browser.navigator.onLine || status === 'offline') {
      onStatus('offline')
      return
    }
    failures++
    onStatus(status === 'CLOSED' ? 'reconnecting' : 'error')
    retry = setTimeout(connect, backoff())
  }

  function connect() {
    if (stopped || channel) return
    if (!browser.navigator.onLine) return lost('offline')
    clearTimeout(retry)
    onStatus('reconnecting')
    try {
      const current = client.channel(`competition-${year}-${++channelId}`, {
        config: { postgres_changes_options: { wait: true } },
      })
      channel = current
      for (const event of ['INSERT', 'UPDATE']) {
        current.on('postgres_changes', {
          event, schema: 'public', table: 'competition_changes', filter: `season_year=eq.${year}`,
        }, (payload) => {
          if (current === channel && payload.new?.season_year === year) schedule()
        })
      }
      current.on('system', {}, ({ status, extension }) => {
        if (current === channel && extension === 'postgres_changes' && status === 'error') lost('CHANNEL_ERROR')
      })
      current.subscribe((status) => {
        if (current !== channel) return
        if (status !== 'SUBSCRIBED') return lost(status)
        // Tanca també el buit entre la lectura inicial i l'alta del canal.
        schedule(subscribed, 0)
        subscribed = true
      })
    } catch {
      lost('CHANNEL_ERROR')
    }
  }

  function offline() {
    lost('offline')
  }

  function resume() {
    if (subscribed && !browser.document.hidden) schedule()
  }

  function stop() {
    stopped = true
    clearInterval(dateCheck)
    browser.removeEventListener('offline', offline)
    browser.removeEventListener('online', connect)
    browser.document.removeEventListener('visibilitychange', resume)
    disconnect()
  }

  browser.addEventListener('offline', offline)
  browser.addEventListener('online', connect)
  browser.document.addEventListener('visibilitychange', resume)
  // El rellotge local només desperta la consulta. La data vàlida ve del servidor.
  const madrid = new Intl.DateTimeFormat('ca', { timeZone: 'Europe/Madrid' })
  let day = madrid.format()
  dateCheck = setInterval(() => {
    const now = madrid.format()
    if (day !== now) resume()
    day = now
  }, 60000)
  connect()
  return { stop, refresh: () => schedule(true, 0), saved: () => schedule() }
}
