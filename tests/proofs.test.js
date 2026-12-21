import test from 'node:test'
import assert from 'node:assert/strict'
import { externalLink, prepareProof, saveResult } from '../src/services/proofs.js'
import { rankParticipants } from '../src/utils/competition.js'

const photo = new Blob(['jpeg'], { type: 'image/jpeg' })
const config = { VITE_SUPABASE_URL: 'https://test.invalid', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test' }

function canvas() {
  const qualities = []
  const element = {
    getContext: () => ({ drawImage() {} }),
    toBlob(resolve, type, quality) {
      qualities.push(quality)
      resolve(new Blob([new Uint8Array(quality > 0.8 ? 600000 : 480000)], { type }))
    },
  }
  globalThis.createImageBitmap = async () => ({ width: 3000, height: 4000, close() {} })
  globalThis.document = { createElement: () => element }
  return { element, qualities }
}

test('Redimensiona en vertical, conserva la proporció i ajusta la qualitat WebP', async () => {
  const { element, qualities } = canvas()
  const file = await prepareProof(photo)
  assert.deepEqual([element.width, element.height], [1440, 1920])
  assert.deepEqual(qualities, [0.9, 0.8])
  assert.equal(file.type, 'image/webp')
  assert.ok(file.size < 500 * 1024)
})

test('Limita fotos comprimides, vídeos, formats i nombre de proves', async () => {
  const { element } = canvas()
  element.toBlob = (resolve) => resolve({ size: 2097153, type: 'image/webp' })
  await assert.rejects(prepareProof(photo), /2 MB/)
  await assert.rejects(prepareProof({ type: 'video/mp4', size: 20971521 }), /enllaç extern/)
  await assert.rejects(prepareProof(new Blob(['fake'], { type: 'video/webm' })), /contingut/)
  await assert.rejects(prepareProof({ type: 'image/svg+xml', size: 34 }), /incompatible/)
  await assert.rejects(saveResult({ links: Array(5) }, [photo], null, null, {}), /cinc/)
})

test('Només accepta enllaços web vàlids', () => {
  for (const bad of ['data:image/jpeg;base64,abc', 'javascript:void(0)', 'https://', 'https://x:70000', 'http://a b', 'ftp://x']) {
    assert.throws(() => externalLink(bad))
  }
  assert.equal(externalLink('https://youtu.be/123'), 'https://youtu.be/123')
})

for (const state of ['ok', 'error', 'cancel', 'rpc']) {
  test('Pujada de la foto i compensació · ' + state, async () => {
    canvas()
    const controller = new AbortController()
    const calls = []
    const progress = []
    globalThis.XMLHttpRequest = class {
      upload = {}
      open(method, url) { assert.match(url, /challenge-proofs\/test.webp$/) }
      setRequestHeader() {}
      abort() { this.onabort() }
      send(blob) {
        assert.equal(blob.type, 'image/webp')
        this.upload.onprogress({ loaded: blob.size / 2 })
        if (state === 'cancel') controller.abort()
        else if (state === 'error') this.onerror()
        else { this.status = 201; this.onload() }
        this.onloadend()
      }
    }
    const client = {
      auth: { getSession: async () => ({ data: { session: { access_token: 'test' } } }) },
      rpc(name, args) {
        calls.push(name)
        if (name === 'submit_result') assert.deepEqual(args.files, ['test.webp'])
        return { throwOnError() {
          if (state === 'rpc' && name === 'submit_result') throw new Error('RPC')
          return { data: ['test.webp'] }
        } }
      },
      storage: { from: () => ({ remove(paths) { calls.push(paths); return {} } }) },
    }
    const result = saveResult({ y: 2026, links: [] }, [photo], controller.signal, (n) => progress.push(n), client, config)
    if (state === 'ok') {
      await result
      assert.deepEqual(progress, [50, 100])
      assert.deepEqual(calls, ['reserve_proofs', 'submit_result'])
    } else {
      await assert.rejects(result)
      assert.deepEqual(calls.slice(-2), ['release_proofs', ['test.webp']])
    }
  })
}

test('Respecta el desempat i les posicions compartides de season_scores', () => {
  const people = ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id }))
  const scores = people.map(({ id }, index) => ({
    participant_id: id, points: 30, position: [4, 1, 3, 1][index],
  }))
  assert.deepEqual(rankParticipants(people, scores).map((p) => p.position), [1, 1, 3, 4])
  assert.deepEqual(rankParticipants(people, scores).map((p) => p.id), ['b', 'd', 'c', 'a'])
})
