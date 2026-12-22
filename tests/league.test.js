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
  const board = page('/reptes')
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
  value.season.active = true
  assert.match(page('/reptes'), /Desafia Ada per la medalla/)
  value.league.awards.push({ medal: 'm', winner: 'Pau', finished: '2027-01-04' })
  assert.match(page('/reptes'), /Desafia Mar per la corona/)
  value.me = participants[0]
  assert.match(page('/reptes'), /Desafia Mar per la corona/)
  value.me = participants[2]
  assert.doesNotMatch(page('/reptes'), /Desafia/)

  const legacy = {
    ...value,
    league: undefined,
    season: { year: 2026, startsOn: '2026-01-01', endsOn: '2026-12-31' },
  }
  const { default: ChallengesPage } = await vite.ssrLoadModule('/src/pages/ChallengesPage.jsx')
  const { default: RulesPage } = await vite.ssrLoadModule('/src/pages/RulesPage.jsx')
  const archived = renderToStaticMarkup(
    h(MemoryRouter, null, h(CompetitionContext.Provider, { value: legacy }, h(ChallengesPage), h(RulesPage))),
  )
  assert.match(archived, /Reglament històric · 2026/)
  assert.match(archived, /Punts i desempat/)
  assert.match(archived, /Reptes del 2026/)
  assert.equal(archived.match(/Per assignar/g).length, 9)
  assert.doesNotMatch(archived, /Proposa una activitat|Desa i aprova/)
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
