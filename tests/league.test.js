import { loadCompetition, visibleSeasons } from '../src/services/competition.js'
import { leagueStats } from '../src/utils/league.js'
import { comparePlayers, conquestMap, duelVictoryMap } from '../src/utils/statistics.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { createServer } from 'vite'

test('La lliga separa les propostes, els reptes de medalla i els de corona', async (t) => {
  const vite = await createServer({
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  t.after(() => vite.close())
  const { default: LeaguePage } = await vite.ssrLoadModule('/src/pages/LeaguePage.jsx')
  const { CompetitionContext } = await vite.ssrLoadModule('/src/hooks/useCompetition.js')
  const participants = ['Ada', 'Pau', 'Mar'].map((name) => ({ id: name, name, initials: name[0] }))
  const medal = {
    id: 'm',
    value: 2,
    leader: 'Ada',
    champion: 'Mar',
    title: 'Escacs',
    rules: 'Mat',
    votes: participants.map((p) => p.id),
  }
  const value = {
    seasons: [],
    participants,
    me: participants[1],
    season: { year: 2027, active: false },
    participantById: Object.fromEntries(participants.map((p) => [p.id, p])),
    challengeById: { m: medal },
    league: {
      medals: [medal],
      matches: [],
      awards: [{ medal: 'm', winner: 'Mar', finished: '2027-01-03' }],
      ranking: participants.map((p) => ({ participant_id: p.id, points: 0, medals: 0, position: 1 })),
    },
  }
  function page(path) {
    return renderToStaticMarkup(
      h(MemoryRouter, { initialEntries: [path] }, h(CompetitionContext.Provider, { value }, h(LeaguePage))),
    )
  }
  assert.match(page('/'), /Classificació/)
  assert.match(page('/'), /Els meus reptes · 0 de 3/)
  medal.votes = ['Ada']
  assert.match(page('/'), /Et falta votar · 1/)
  assert.equal(page('/reptes?pendent=1').match(/<article /g).length, 1)
  assert.match(page('/reptes?pendent=1'), /Aprovo l’activitat/)
  medal.votes = participants.map((p) => p.id)
  assert.match(page('/reptes?pendent=1'), /Has votat totes les propostes/)
  const board = page('/reptes')
  assert.equal(board.match(/Proposa una activitat/g).length, 3)
  value.role = 'admin'
  assert.equal(page('/reptes').match(/Proposa una activitat/g).length, 8)
  value.role = 'participant'
  assert.match(board, /Proposa una activitat/)
  assert.match(board, /Per participant/)
  assert.match(board, /Per medalla/)
  assert.deepEqual(
    [...board.matchAll(/<article aria-label="([^"]+)"/g)].map((m) => m[1]),
    participants.flatMap((p) => ['Bronze', 'Plata', 'Or'].map((tier) => p.name + ' · ' + tier)),
  )
  const rules = page('/reglament')
  assert.match(rules, /FIRST/)
  assert.match(rules, /KING/)
  assert.match(rules, /48 hores d’immunitat en aquella activitat/)
  assert.match(rules, /sense tenir la medalla/)
  assert.doesNotMatch(rules, /punts provisionals/)
  assert.match(page('/participants'), /Corones/)
  assert.match(page('/duels'), /No hi ha duels/)
  assert.match(page('/historial'), /Encara no hi ha resultats/)
  assert.match(page('/validacions'), /Validacions/)
  assert.match(page('/rivalitats'), /Mapa de conquestes/)
  assert.match(page('/palmares'), /Palmarès/)
  assert.doesNotMatch(page('/administracio'), /Historial d’accessos/)
  assert.doesNotMatch(page('/administracio/seguretat'), /Historial d’accessos/)
  value.role = 'admin'
  assert.match(page('/administracio'), /href="\/administracio\/seguretat"/)
  const { default: SecurityPage } = await vite.ssrLoadModule('/src/pages/SecurityPage.jsx')
  const history = () => renderToStaticMarkup(
    h(MemoryRouter, null, h(CompetitionContext.Provider, { value }, h(SecurityPage))),
  )
  assert.match(history(), /Historial d’accessos/)
  assert.match(history(), /Només alertes/)
  value.role = 'participant'
  assert.equal(history(), '')
  value.season.active = true
  assert.doesNotMatch(page('/reptes'), /Proposa una activitat|Modifica la proposta|Aprovo l’activitat/)
  assert.match(page('/reptes'), /Desafia Ada per la medalla/)
  value.league.awards.push({ medal: 'm', winner: 'Pau', finished: '2027-01-04' })
  assert.match(page('/reptes'), /Desafia Mar per la corona/)
  value.me = participants[0]
  assert.match(page('/reptes'), /Desafia Mar per la corona/)
  value.me = participants[2]
  assert.doesNotMatch(page('/reptes'), /Desafia/)

  value.league = undefined
  value.season = { year: 2027, pendingActivation: true }
  assert.match(page('/reglament'), /Punts i desempat/)
  assert.doesNotMatch(page('/reglament'), /Reglament històric|2026/)
  assert.equal(page('/reptes').match(/Per assignar/g).length, 9)
  assert.doesNotMatch(page('/reptes'), /2026|Proposa una activitat|Desa i aprova/)
})

test('Un any antic guardat no carrega dades històriques ni apareix al selector o al palmarès', async () => {
  const prior = { year: 2026, participant_id: 'p' }
  const current = {
    year: 2027, participant_id: 'p', medal_league: true, role: 'participant',
    starts_on: '2027-01-01', ends_on: '2027-12-31', today: '2026-12-31',
  }
  assert.deepEqual(visibleSeasons([]), [])
  assert.deepEqual(visibleSeasons([{ ...prior, medal_league: false }]), [])
  const api = {
    listSeasons: () => visibleSeasons([current, { ...prior, medal_league: false }]),
    listRevisions: (year) => { assert.equal(year, 2027); return [] },
    queries: {
      members: (year) => { assert.equal(year, 2027); return [{ participant: { id: 'p' } }] },
      notifications: (year) => { assert.equal(year, 2027); return [] },
    },
    leagueState: (year) => { assert.equal(year, 2027); return { data: { medals: [] } } },
  }
  const before = await loadCompetition(2026, null, null, false, api)
  assert.deepEqual(before.competition.seasons.map((s) => s.year), [2027])
  assert.equal(before.competition.season.active, false)
  current.today = '2027-01-01'
  const start = await loadCompetition(2027, null, before, false, api)
  assert.equal(start.competition.season.active, true)
  current.today = '2028-01-01'
  const end = await loadCompetition(2027, null, start, false, api)
  assert.equal(end.competition.season.closed, true)
})

test('Sense la migració, la vista prèvia només consulta el grup vinculat', async () => {
  const api = {
    listSeasons: () => visibleSeasons([{ year: 2026, participant_id: 'p' }]),
    queries: { members: () => [{ participant: { id: 'p' } }] },
  }
  const { competition } = await loadCompetition(0, null, null, false, api)
  assert.deepEqual(competition.season, { year: 2027, pendingActivation: true })
  assert.equal(competition.me.id, 'p')
  assert.equal(competition.league, undefined)
  assert.deepEqual(competition.notifications, [])
})

test('Una medalla compta una vegada encara que la corona torni al líder', () => {
  const participants = [{ id: 'a' }, { id: 'b' }]
  const league = {
    as_of: '2027-01-10T00:00:00Z',
    medals: [{ id: 'm', leader: 'a', champion: 'a', value: 2, votes: ['a', 'b'] }],
    ranking: [
      { participant_id: 'b', medals: 1, points: 3 },
      { participant_id: 'a', medals: 0, points: 0 },
    ],
    awards: [{ medal: 'm', winner: 'b', value: 2, first_bonus: 1, finished: '2027-01-02T00:00:00Z' }],
    matches: [
      {
        id: 1,
        medal: 'm',
        status: 'finished',
        challenger: 'b',
        defender: 'a',
        winner: 'b',
        earned: true,
        transferred: true,
        finished: '2027-01-02T00:00:00Z',
      },
      {
        id: 2,
        medal: 'm',
        status: 'finished',
        challenger: 'a',
        defender: 'b',
        winner: 'a',
        crown: true,
        transferred: true,
        finished: '2027-01-05T00:00:00Z',
      },
      { id: 3, medal: 'm', status: 'accepted', challenger: 'b', defender: 'a', report: { victor: 'b' } },
    ],
  }
  const stats = leagueStats(league, participants, { active: true, year: 2027 })
  assert.deepEqual(conquestMap(stats.activity)('b', 'a'), ['m'])
  assert.deepEqual(conquestMap(stats.activity)('a', 'b'), [])
  assert.deepEqual(
    duelVictoryMap(stats.activity)('a', 'b').map((e) => e.id),
    [2],
  )
  assert.deepEqual(
    duelVictoryMap(stats.activity)('b', 'a').map((e) => e.id),
    [1],
  )
  assert.deepEqual(duelVictoryMap(stats.activity, 'crown')('b', 'a'), [])
  assert.deepEqual(duelVictoryMap(stats.activity, 'medal')('a', 'b'), [])
  assert.equal(comparePlayers(stats.activity, 'a', 'b').left.games, 2)
  assert.equal(stats.insights[0].medals['La revenja'].earned_at, '2027-01-05T00:00:00.000Z')
  assert.equal(stats.insights[1].longest_reign, 3)
  assert.equal(stats.history[1].history.at(-1).points, 3)
  assert.equal(stats.leaderboard[0].crowns, 0)
})
