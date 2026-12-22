import test from 'node:test'
import assert from 'node:assert/strict'
import { comparePlayers, conquestMap, duelVictoryMap, daysLeft, personalStats } from '../src/utils/statistics.js'

const activity = [
  { participantId: 'b', rival_id: 'a', duel_result: 'draw' },
  { participantId: 'b', rival_id: 'a', duel_result: 'defender', previousChampionId: 'a', crown_changed: true },
  { participantId: 'a', rival_id: 'c', duel_result: 'challenger', previousChampionId: 'c', crown_changed: true },
  { participantId: 'a', challengeId: 'r1', owner_id: 'b', isConquest: true },
  { participantId: 'a', challengeId: 'r2', owner_id: 'b', isConquest: true, crown_changed: true, previousChampionId: 'c' },
]

test('El mapa agrupa reptes diferents segons el propietari original', () => {
  const cell = conquestMap([...activity, activity.at(-1)])
  assert.deepEqual(cell('a', 'b'), ['r1', 'r2'])
  assert.deepEqual(cell('a', 'c'), [])
  assert.deepEqual(cell('b', 'a'), [])
})

test('La rivalitat diferencia conquesta, robatori al rival, duel guanyat pel defensor i empat', () => {
  const { left, right, recent } = comparePlayers(activity, 'a', 'b')
  assert.equal(left.games, 2)
  assert.equal(left.lost, 1)
  assert.equal(left.draws, 1)
  assert.equal(right.won, 1)
  assert.equal(right.stolen, 1)
  assert.equal(left.stolen, 0)
  assert.deepEqual(left.conquests, ['r1', 'r2'])
  assert.equal(recent.length, 4)
})

test('Estadístiques personals, intents no oficials i absència de duels', () => {
  const registered = activity.map((e) => ({ participant_id: e.participantId, defender_id: e.rival_id }))
  const data = { activity, results: [...registered, { participant_id: 'a', state: 'pending' }],
    history: [], insights: [], bests: [{ participant_id: 'a' }, { participant_id: 'c' }] }
  const stats = personalStats(data, 'a')
  assert.equal(stats.gained, 2)
  assert.equal(stats.dropped, 1)
  assert.equal(stats.rate, 33)
  assert.equal(stats.registered, 6)
  assert.equal(stats.validated, 5)
  assert.equal(stats.bests.length, 1)
  assert.equal(personalStats(data, 'd').rate, null)
})

test('El compte enrere inclou el darrer dia de Madrid i admet anys de traspàs', () => {
  const endsOn = '2024-03-01'
  assert.equal(daysLeft({ today: '2024-02-28', endsOn }), 3)
  assert.equal(daysLeft({ today: endsOn, endsOn }), 1)
  assert.equal(daysLeft({ today: '2024-03-02', endsOn }), 0)
})

test('El mapa compta les defenses, les repeticions i les corones contra el rival real', () => {
  const match = {
    challengeId: 'escacs', owner_id: 'a', participantId: 'c', rival_id: 'b',
    duelKind: 'crown', duel_result: 'challenger', crown_changed: true,
  }
  const events = [
    { ...match, id: 1 },
    { ...match, id: 2, duel_result: 'defender', crown_changed: false },
    { ...match, id: 3, duel_result: 'draw' },
    { ...match, id: 4, participantId: 'a', duelKind: 'medal', duel_result: 'defender', crown_changed: false },
    { ...match, id: 5, participantId: 'b', rival_id: 'a', duelKind: 'medal', isConquest: true },
    { id: 6, participantId: 'c', owner_id: 'b', isConquest: true },
  ]
  const all = duelVictoryMap(events)
  assert.deepEqual(all('c', 'b').map(e => e.id), [1, 2])
  assert.deepEqual(all('c', 'a'), [])
  assert.deepEqual(all('a', 'b').map(e => e.id), [4])
  assert.deepEqual(all('b', 'a').map(e => e.id), [5])
  assert.equal(duelVictoryMap(events, 'medal')('c', 'b').length, 0)
  assert.equal(duelVictoryMap(events, 'crown')('c', 'b').length, 2)
})
