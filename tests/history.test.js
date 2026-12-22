import assert from 'node:assert/strict'
import test from 'node:test'
import { matchesHistoryFilters } from '../src/utils/history.js'

const events = [
  { player: 'a', rival: 'b', medal: true, crown: true, date: '2027-01-31T23:15:00Z' },
  { player: 'b', rival: 'c', medal: true, crown: false, date: '2027-02-13T12:15:00Z' },
  { player: 'b', rival: 'a', medal: false, crown: true, date: '2027-06-30T22:15:00Z' },
  { player: 'a', rival: 'c', medal: false, crown: false, date: '2027-07-14T12:15:00Z' },
]

const filtered = (filters) => events.filter((event) => matchesHistoryFilters(filters, event))

test('Un duel amb dues recompenses apareix una sola vegada i en tots dos filtres', () => {
  assert.deepEqual(filtered({}), events)
  assert.deepEqual(filtered({ type: 'medal' }), [events[0], events[1]])
  assert.deepEqual(filtered({ type: 'crown' }), [events[0], events[2]])
})

test('El mes és el de Madrid, tant a l’hivern com a l’estiu', () => {
  assert.deepEqual(filtered({ month: '01' }), [])
  assert.deepEqual(filtered({ month: '02' }), [events[0], events[1]])
  assert.deepEqual(filtered({ month: '06' }), [])
  assert.deepEqual(filtered({ month: '07' }), [events[2], events[3]])
})

test('Es poden combinar participant, activitat i mes i buidar tots els filtres', () => {
  assert.deepEqual(filtered({ participant: 'a', type: 'medal', month: '02' }), [events[0]])
  assert.deepEqual(filtered({ participant: 'c', type: 'medal', month: '02' }), [events[1]])
  assert.deepEqual(filtered({ participant: 'c', type: 'crown', month: '07' }), [])
  assert.deepEqual(filtered({ participant: '', type: '', month: '' }), events)
})
