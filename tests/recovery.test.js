import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { createServer } from 'vite'

test('La recuperació admet sessions obertes i només permet canviar la contrasenya amb un enllaç vàlid', async (t) => {
  const vite = await createServer({
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  t.after(() => vite.close())
  const { default: LoginPage } = await vite.ssrLoadModule('/src/pages/LoginPage.jsx')
  const { AuthContext } = await vite.ssrLoadModule('/src/hooks/useAuth.js')
  const user = { email: 'participant@example.org' }
  function page(mode, account, recovery = false) {
    const value = { user: account, recovery }
    return renderToStaticMarkup(
      h(MemoryRouter, null, h(AuthContext.Provider, { value }, h(LoginPage, { mode }))),
    )
  }

  const signedIn = page('request', user)
  assert.match(signedIn, /type="email"/)
  assert.match(signedIn, /value="participant@example.org"/)
  assert.match(signedIn, /Envia’m l’enllaç/)
  assert.match(signedIn, /Torna al tauler/)
  assert.doesNotMatch(signedIn, /type="password"|readonly/i)

  const signedOut = page('request', null)
  assert.match(signedOut, /type="email"/)
  assert.match(signedOut, /href="\/login"/)
  assert.doesNotMatch(signedOut, /participant@example.org/)

  const invalid = page('reset', user)
  assert.match(invalid, /href="\/recuperar"/)
  assert.doesNotMatch(invalid, /type="password"/)
  assert.equal(page('reset', user, true).match(/type="password"/g).length, 2)
})
