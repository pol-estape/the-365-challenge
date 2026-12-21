import assert from 'node:assert/strict'
import test from 'node:test'
import { loadCompetition } from '../src/services/competition.js'
import { watchCompetition } from '../src/services/realtime.js'

function fixture(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const tick = async (ms = 180) => {
    t.mock.timers.tick(ms)
    await new Promise((resolve) => setImmediate(resolve))
  }
  const channels = new Set()
  const client = {
    channel(name, options) {
      assert.equal(options.config.postgres_changes_options.wait, true)
      const channel = {
        bindings: [],
        on(type, filter, callback) {
          if (type === 'postgres_changes') this.bindings.push({ filter, callback })
          return this
        },
        subscribe(callback) {
          this.status = callback
          callback('SUBSCRIBED')
        },
        emit(year = 2026, event = 'UPDATE') {
          this.bindings.find((b) => b.filter.event === event).callback({
            new: { season_year: year, points: 9999 },
          })
        },
      }
      channels.add(channel)
      return channel
    },
    async removeChannel(channel) {
      channels.delete(channel)
      channel.status('CLOSED')
    },
  }
  const rows = {
    members: ['pol', 'gon'].map((id) => ({ participant: { id, name: id } })),
    challenges: [{ id: 'repte', category_id: 'a', owner_id: 'pol', champion_id: 'pol' }],
    categories: [{ id: 'a' }], attempts: [], events: [], proposals: [], duels: [], bests: [],
    insights: [], history: [], notifications: [],
    scores: [{ participant_id: 'pol', position: 1, crowns: 1, points: 10 },
      { participant_id: 'gon', position: 2, crowns: 0, points: 0 }],
  }
  const revisions = {}
  function change(...sources) {
    for (const key of sources) revisions[key] = (revisions[key] ?? 0) + 1
    for (const channel of channels) channel.emit()
  }
  async function login(id, year = 2026) {
    const calls = []
    const browser = Object.assign(new EventTarget(), { navigator: { onLine: true }, document: new EventTarget() })
    const api = {
      listSeasons: () => [{ year, participant_id: id, role: 'participant' }],
      listRevisions: () => Object.entries(revisions).map(([source, revision]) => ({ source, revision })),
      queries: Object.fromEntries(Object.keys(rows).map((key) => [key, () => {
        calls.push(key)
        return structuredClone(key === 'notifications' ? rows[key].filter((n) => n.participant_id === id) : rows[key])
      }])),
    }
    const load = (y, signal, previous, force) => loadCompetition(y, signal, previous, force, api)
    const initial = await load(year)
    calls.length = 0
    const session = { data: initial.competition, calls, api, browser, updates: 0 }
    const live = watchCompetition(client, initial, {
      onData(data) { session.data = data; session.updates++ },
      onStatus(status) { session.status = status },
    }, browser, load)
    t.after(live.stop)
    const channel = [...channels].at(-1)
    await tick(0)
    return Object.assign(session, live, { channel })
  }
  return { login, rows, channels, change, tick }
}

test('Dos comptes veuen intents, validacions, corona i classificació sense duplicar activitat', async (t) => {
  const { login, rows, tick, change } = fixture(t)
  const a = await login('pol')
  const b = await login('gon')
  const attempt = { id: '1', challenge_id: 'repte', participant_id: 'gon', witnesses: [{ participant_id: 'pol' }] }
  rows.attempts.push(attempt)
  change('attempts')
  b.saved()
  await tick()
  assert.equal(a.data.results[0].state, 'pending')
  assert.deepEqual(a.calls, ['attempts'])
  assert.equal(a.data.leaderboard[0].points, 10)

  attempt.validations = { decision: 'approved' }
  rows.scores = [{ participant_id: 'pol', position: 2, crowns: 0, points: 0 },
    { participant_id: 'gon', position: 1, points: 15, crowns: 1, conquests: 1, permanent: 5, provisional: 10 }]
  rows.challenges[0].champion_id = 'gon'
  const event = { ...attempt, is_conquest: true, crown_changed: true, previous_champion_id: 'pol' }
  rows.events.push(event, event)
  change('reviews')
  change('validations')
  a.saved()
  await tick()
  for (const session of [a, b]) {
    assert.equal(session.data.results[0].state, 'approved')
    assert.equal(session.data.leaderboard[0].id, 'gon')
    assert.equal(session.data.leaderboard[0].points, 15)
    assert.equal(session.data.challengeById.repte.championId, 'gon')
    assert.equal(session.data.activity.length, 1)
    assert.equal(session.data.conquestHistory.length, 1)
    assert.deepEqual(session.calls.sort(), ['attempts', 'attempts', 'bests', 'challenges', 'events', 'history', 'insights', 'scores'])
  }
  b.channel.emit()
  await tick()
  assert.equal(b.calls.length, 8)
})

test('Un avís rellegeix la bústia pròpia i el progrés sense duplicats ni canvis de puntuació', async (t) => {
  const { login, tick, change, rows } = fixture(t)
  const a = await login('pol')
  const b = await login('gon')
  rows.notifications.push({ id: '1', kind: 'medal', participant_id: 'pol', read_at: null })
  rows.insights.push({ participant_id: 'pol', longest_reign: 100 })
  change('notifications')
  change('notifications')
  await tick()
  assert.deepEqual(a.calls, ['notifications', 'insights'])
  assert.equal(a.data.notifications.length, 1)
  assert.equal(b.data.notifications.length, 0)
  assert.equal(a.data.insights[0].longest_reign, 100)
  assert.equal(a.data.leaderboard[0].points, 10)
  rows.notifications[0].read_at = '2026-05-01'
  change('notifications')
  await tick()
  assert.equal(a.data.notifications[0].read_at, '2026-05-01')
})

test('L’aprovació d’un repte actualitza la corona i el rebuig d’un intent el treu dels pendents', async (t) => {
  const { login, rows, change, tick } = fixture(t)
  const a = await login('pol')
  rows.proposals.push({ id: 'nou', category_id: 'a', owner_id: 'gon', state: 'pending' })
  change('proposals')
  await tick()
  assert.deepEqual(a.calls, ['proposals'])
  rows.proposals[0].state = 'approved'
  rows.challenges.push({ id: 'nou', category_id: 'a', owner_id: 'gon', champion_id: 'gon' })
  Object.assign(rows.scores[1], { crowns: 1, position: 1, points: 10 })
  change('proposals', 'challenges')
  await tick()
  assert.equal(a.data.challengeById.nou.championId, 'gon')
  assert.deepEqual(a.data.leaderboard.map((p) => p.position), [1, 1])
  rows.attempts.push({ id: '2', challenge_id: 'nou', participant_id: 'pol', witnesses: [] })
  change('attempts')
  await tick()
  assert.equal(a.data.results[0].state, 'pending')
  rows.attempts[0].validations = [{ decision: 'rejected' }]
  change('reviews', 'validations')
  await tick()
  assert.equal(a.data.results[0].state, 'rejected')
  assert.equal(a.data.activity.length, 0)
})

test('Canal únic, duels, filtre d’edició, canvi de temporada i tancament de sessió', async (t) => {
  const { login, rows, channels, change, tick } = fixture(t)
  const a = await login('pol')
  assert.equal(channels.size, 1)
  assert.equal(a.channel.bindings.length, 2)
  for (const { filter } of a.channel.bindings) {
    assert.equal(filter.table, 'competition_changes')
    assert.equal(filter.filter, 'season_year=eq.2026')
  }
  a.channel.emit(2027)
  await tick()
  assert.equal(a.updates, 0)
  rows.duels.push({ challenge_id: 'repte', defender_id: 'pol' })
  change('duels')
  a.channel.emit(2026, 'INSERT')
  await tick()
  assert.deepEqual(a.calls, ['duels'])
  assert.equal(a.data.duels.length, 1)
  a.stop()
  const b = await login('pol', 2027)
  assert.equal(channels.size, 1)
  assert.equal(b.channel.bindings[0].filter.filter, 'season_year=eq.2027')
  a.channel.emit()
  b.channel.emit(2027)
  b.stop()
  b.browser.dispatchEvent(new Event('online'))
  await tick(5000)
  assert.equal(channels.size, 0)
  assert.equal(a.updates, 1)
  assert.equal(b.updates, 0)
})

test('Desconnexió, error del canal i recuperació de dades oficials perdudes', async (t) => {
  const { login, rows, channels, tick } = fixture(t)
  const a = await login('pol')
  a.browser.navigator.onLine = false
  a.browser.dispatchEvent(new Event('offline'))
  assert.equal(a.status, 'offline')
  assert.equal(channels.size, 0)
  rows.scores[0].points = 32
  assert.equal(a.data.leaderboard[0].points, 10)
  a.browser.navigator.onLine = true
  a.browser.dispatchEvent(new Event('online'))
  assert.equal(a.status, 'reconnecting')
  await tick(0)
  assert.equal(a.status, 'connected')
  assert.equal(a.data.leaderboard[0].points, 32)
  const current = [...channels][0]
  current.status('CHANNEL_ERROR')
  assert.equal(a.status, 'error')
  await tick(1000)
  await tick(0)
  assert.equal(channels.size, 1)
  assert.equal(a.status, 'connected')
})

test('Un canvi durant la consulta queda pendent i una resposta tardana no sobreviu a la sessió', async (t) => {
  const { login, tick, change } = fixture(t)
  const a = await login('pol')
  const slow = Promise.withResolvers()
  a.api.queries.duels = () => slow.promise
  change('duels')
  await tick()
  change('proposals')
  await tick()
  assert.equal(a.updates, 0)
  slow.resolve([])
  await tick()
  await tick()
  assert.deepEqual(a.calls, ['proposals'])
  const late = Promise.withResolvers()
  a.api.queries.duels = () => late.promise
  change('duels')
  await tick()
  a.stop()
  late.resolve([])
  await tick()
  assert.equal(a.updates, 2)
})

test('Error de lectura, reintent sense perdre dades i baixa de la inscripció', async (t) => {
  const { login, tick, channels, change } = fixture(t)
  const a = await login('pol')
  const original = a.api.queries.attempts
  a.api.queries.attempts = () => { throw new Error('Error de xarxa') }
  change('attempts')
  await tick()
  assert.equal(a.status, 'error')
  assert.equal(a.data.me.id, 'pol')
  a.api.queries.attempts = original
  await tick(1000)
  assert.equal(a.status, 'connected')
  a.api.listSeasons = () => []
  a.browser.document.dispatchEvent(new Event('visibilitychange'))
  await tick()
  assert.equal(a.data, null)
  assert.equal(channels.size, 0)
})
